# Legal corpus re-verification and public benchmarks

**Status:** PROPOSED (planning branch `plan/legal-phase10-v2`; v2 research for Phase 10, decisions D-22 to D-24, D-29, D-32 to D-36, D-45, D-47)
**Date:** 2026-11-28. Every web fact was checked that day. Marks: **V** read on the primary page given (the maintainer's own site, the authors' own dataset card, or the maintainer's own API answering a probe); **V2** secondary source or search snippet only; **U** not verified; **E** my estimate, calculated from V numbers and not measured.
**Rule applied (D-22):** a licence that is only V2 or U means the resource is not admitted for that use.
**What was touched:** licence pages, dataset cards, API documentation, small metadata answers (row counts, column names, identifier values, HTTP headers). No corpus file and no benchmark data file was downloaded. Nothing was written into the repository except this note and the corrections in `CORPUS.md`. No benchmark question and no document text is quoted here.

## 1. Summary

| Resource | Verdict | Reason in one line |
|---|---|---|
| Normattiva open data | **use** | CC BY 4.0 since 1 January 2026, read on the portal's own page; API answers without key or registration |
| EUR-Lex Italian versions | **use** | reuse for commercial and non-commercial purposes, read on the legal notice; anonymous Cellar routes answer |
| Corte costituzionale open data | **use for eval; train use open** | CC BY-SA 3.0; share-alike makes fine-tuning use unclear (owner decision B-5) |
| Gazzetta Ufficiale | **admitted by its wording, not used** | reuse wording found on its home page; no API, no validity dates, Normattiva carries the acts (D-29) |
| Corte di Cassazione (SentenzeWeb) | **not admitted** (already out of v1) | its conditions forbid commercial use, reuse with AI systems and mass access |
| JuriFindIT (Italian statutory article retrieval, EACL 2026) | **suitable in substance; not admitted until owner decision B-1** | the only real Italian legal retrieval set found; licence CC BY-NC-SA 4.0 |
| EUR-Lex-Sum (Italian part) | **auxiliary; derived probe S is sound** | summarisation set; summary-to-act known-item probe, 187 dev and 188 test queries |
| MultiEURLEX (Italian part) | **auxiliary; derived probe T is weak** | classification set; descriptor-to-acts topic probe; circular for any EuroVoc arm |
| LEXTREME Italian tasks | **auxiliary, not used** | classification and entity tagging only; one task is non-commercial |
| Italian bar, notary, magistrate exams | **nothing usable** | the bar exam has no multiple-choice part; no official bank with keys and a reuse licence |
| Police commissioner question banks | **not admitted** | official and public, but the site licence is CC BY-NC-ND 2.5 IT |
| ITALIC, Mult-IT, ITA-CASEHOLD, Clash-of-Leges, LegalITA, Swiss sets | **not used** | not legal retrieval, or no licence, or out-of-scope source (table in B.4) |

Three findings matter most for planning:

1. **A real Italian legal retrieval benchmark exists.** `CORPUS.md` said none was found. JuriFindIT has 895 expert-written questions with relevance judgements over 23,617 units from 159 documents, including the Constitution and all four codes. Its licence is non-commercial. Whether it can be used is an owner decision, and that decision changes the corpus split: every act it covers can never be TRAIN (D-35).
2. **Without JuriFindIT, no public set is suitable without derivation.** The public class of the scorecard then holds derived probes only, on EU legislation only, measuring the retriever stack only. Nothing public would test national law. The record must say this in plain words.
3. **The overlap rule reaches further than Tier C.** The implementing-pair rule of `GOLDEN-SET.md` carries a public-set EU act's "never TRAIN" mark to the national act that implements it. The identifier lists must exist before plan 10-02 task 3 writes the split, so the choice of public sets has to be fixed before that task runs.

## Part A. Corpus sources, re-verified

### A.1 Normattiva open data (IPZS)

| Fact | Finding | Mark |
|---|---|---|
| Licence page | `https://dati.normattiva.it/Dati-disponibili` (footer link "Licenza d'uso"; script-rendered, read with a browser engine) | V |
| Licence wording | "a decorrere dal 1° gennaio 2026 sarà possibile scaricare e utilizzare con licenza “Creative Commons CC BY 4.0” e medesima paternità i dati inerenti a tutti gli atti normativi pubblicati sul portale Normattiva" in the versions "originaria", "vigente ad una qualsiasi data (anche detti in point-in-time)" and "multi-vigente" | V |
| Earlier phases, for the file | experimental phase under "Creative Commons CC BY 4.0 NC"; CC BY 4.0 for a limited scope from 1 July 2025; full scope from 1 January 2026 | V |
| Legal notice | `https://dati.normattiva.it/note-legali`: "La riproduzione dei testi forniti nel formato elettronico è consentita purchè venga menzionata la fonte, il carattere non autentico e gratuito." Texts "non hanno carattere di ufficialità" | V |
| API key or registration | The OpenAPI file declares no security scheme. On the production host, `GET .../collections/collection-predefinite` and 14 calls to `POST .../atto/dettaglio-atto-urn` were answered with a generic User-Agent and no key (11 with HTTP 200; 3 with HTTP 404, each for a deliberately wrong annex number) | V |
| E-mail address | Web flow for a user-made collection: an e-mail address is required and the download link is sent by e-mail ("L’utente inserisce un indirizzo e-mail"). API flow: `email` is "(opzionale)" in the specification (revision 07, 3 September 2025) and is not in the schema's `required` list; the token comes back in the response body | V |
| Stated limits | at most 7,000 acts per search or export ("limite consentito di 7000"); the "aggiornati" search covers at most 12 months; HTTP 529 means "Il servizio è sovraccarico". No rate limit is stated | V |
| Pre-built collections | 23 collections in original (O), in-force (V) and multi-version (M) form (the collection of repealed acts in original form only), downloadable without e-mail through `collection-preconfezionata`. "Codici": 40 acts. Others, for scale: "Regi decreti" 91,346; "DPR" 47,763; "Decreti Legislativi" 2,939; "Testi Unici" 257 | V |
| Formats | Akoma Ntoso XML, NormeInRete XML, JSON, HTML, ELI URIs; PDF, EPUB and RTF for pre-built collections only | V |
| Firewall | `https://dati.normattiva.it/robots.txt` still answers HTTP 409 from the protection system. `https://www.normattiva.it/robots.txt` disallows `/ricerca/` and `/mfr/ricerca/` only. The documented API paths were not refused | V |
| Which 40 acts are in "Codici" | not read (it would need the download) | U |

Verdict: **use**. All three D-22 uses are covered by CC BY 4.0 with attribution: `eval`, `train` and `serve`. The attribution line of `CORPUS.md` stays, with the licence name added. The specification PDF itself carries "Sono vietate copie e distribuzioni" in its footer; it is documentation, not data, and it is not copied anywhere.

Planning notes:
- Tier A can come from the pre-built "Codici" collection in multi-version form with one request per format. This avoids the asynchronous export and its e-mail field for the largest acts.
- Version identity needs care. For article 575 of the criminal code the API returned three different validity periods (1931-07-01 to 1982-09-28, 1991-05-13 to 2011-10-12, and from 2011-10-13), yet the sentence of the article was the same in all three answers; only the note references and the update notes under it differed. A version whose article text is unchanged is not a `point_in_time` item. Plan 10-02 already drops a version whose Markdown hash equals the one before it; that only works if the update notes are removed before hashing.

### A.2 Gazzetta Ufficiale — verdict under D-29

| Fact | Finding | Mark |
|---|---|---|
| Reuse wording | Home page `https://www.gazzettaufficiale.it/`: "La riproduzione dei testi forniti nel formato elettronico è consentita purché venga menzionata la fonte, il carattere non autentico e gratuito." | V |
| Authenticity | Same page: "l'unico testo definitivo è quello pubblicato sulla Gazzetta Ufficiale a mezzo stampa, che prevale in caso di discordanza" | V |
| Named licence, open-data page, legal-notes page | none on the home page; footer links are privacy, certified gazette, PDF format, accessibility | V (for the pages read) |
| API or bulk route | none offered; acts are reached by search pages and by ELI or URN links; `robots.txt` answers the "page not found" page | V |
| Content | acts as published (not consolidated); text from 1988 for the general series, PDF only for many older issues | V |

`CORPUS.md` said "No reuse licence found; footer Copyright © 2012 IPZS". That was wrong on the first point: the reuse wording is on the home page. The copyright footer was not seen on the page today.

Verdict: **admitted by D-22 for `eval` and `serve` with attribution; not used.** It adds nothing to the corpus: Normattiva is built on the same archive (the Gazzetta's own guide page says the Normattiva project "pone le sue basi sullo stesso archivio della "Gazzetta Ufficiale - Serie Generale"", V), has structure and validity dates, and has an API. The Gazzetta has no stated permission for automated access and no bulk route. Its one useful element, the publication reference of each act, is already in the Normattiva answer (`annoGU`, `numeroGU`). D-29 is answered: it stays out as a corpus source.

### A.3 EUR-Lex, Italian versions

| Fact | Finding | Mark |
|---|---|---|
| Legal notice | `https://eur-lex.europa.eu/content/legal-notice/legal-notice.html` (read with a browser engine; a plain client gets HTTP 202 and an empty body) | V |
| Wording, legal documents | "The Commission’s document reuse policy is based on Decision 2011/833/EU. Unless otherwise specified, you can re-use the legal documents published in EUR-Lex for commercial or non-commercial purposes." | V |
| Wording, consolidated texts and summaries | "The copyright for the editorial content of this website, the summaries of EU legislation and the consolidated texts, which is owned by the EU, is licensed under the Creative Commons Attribution 4.0 International licence." | V |
| Wording, metadata | "EUR-Lex metadata is dedicated to the public domain in accordance with the Creative Commons CC0 1.0 Universal Public Domain Dedication deed." | V |
| Exceptions | documents with special conditions (the notice names the International Accounting Standards); third-party works; identifiable private individuals; logos and other industrial property | V |
| Decision 2011/833/EU | Article 4: documents are available for reuse "for commercial or non-commercial purposes", "without charge", "without the need to make an individual application". Article 6(2): conditions may include "the obligation for the reuser to acknowledge the source" and "the obligation not to distort the original meaning or message" (read through the Publications Office repository, CELEX 32011D0833) | V |
| Anonymous REST route | `https://publications.europa.eu/resource/celex/<CELEX>` with `Accept` and `Accept-Language: it` headers answered HTTP 303 to the Italian XHTML file and, with another `Accept` value, to the XML metadata notice; no login. Two HEAD requests, no content fetched | V |
| Anonymous SPARQL route | `https://publications.europa.eu/webapi/rdf/sparql` answered a one-row query, no login | V |
| Routes that need an account | the webservice ("If you are a registered user"); the data dump ("you will need an EU login account") | V |
| Stated limits | none on the reuse page (`.../content/help/data-reuse/reuse-contents-eurlex-details.html`). It says "For large volumes of data, use one of the mass data download services". The Cellar manual was not read | V for the page, U for the manual |

Verdict: **use**, all three uses, with the attribution line of `CORPUS.md` and a note of changes for consolidated texts (CC BY 4.0). Fetch from the Cellar host, not from EUR-Lex pages.

### A.4 Corte costituzionale open data

| Fact | Finding | Mark |
|---|---|---|
| Licence | `https://dati.cortecostituzionale.it/` and its download page: "I dati disponibili in vari formati sono rilasciati con licenza Creative Commons (CC BY SA 3.0) per il libero riuso." | V |
| Formats | XML, CSV, JSON; a SPARQL page at `/sparql/snorql` | V |
| Dumps of decisions | three files by period, not by year. Sizes from HTTP headers: 2001 to today 57.6 MB (XML), 56.8 MB (JSON), 56.2 MB (CSV); 1981 to 2000 36.2 MB (XML); 1956 to 1980 14.9 MB (XML). Headnotes 2001 to today 11.7 MB | V |
| Count | the home page says "circa 20.000 testi", the download page "circa 18.000 testi" | V (the two pages disagree) |
| Update rhythm | the download page says both "aggiornati giornalmente" and "con cadenza settimanale"; the files' Last-Modified was 2026-11-28 | V |

Verdict: **use for `eval`**. Tier D (2015 to 2025) is one request for the 2001-to-today file, then a local selection. `serve` is owner decision 5 (already listed). `train` is new: a model fine-tuned on share-alike text may or may not count as an adaptation; the wording does not settle it. Under D-22 an unclear use is not used, so **Tier D text stays out of fine-tuning pairs unless the owner decides otherwise (decision B-5).**

### A.5 The Constitution and the four codes on Normattiva

All five answered the URN detail call with consolidated text and article-level validity dates (`articoloDataInizioVigenza`, `articoloDataFineVigenza`; an open end is `99999999`). All **V** by probe, 2026-11-28.

| Text | URN:NIR of the act | Where the articles are | Structural points for conversion |
|---|---|---|---|
| Constitution | `urn:nir:stato:costituzione:1947-12-27` | in the act itself (`~art1`) | type code `COS`; no act number and no act date in the answer (all zero); published in GU 298 of 27 December 1947 |
| Civil code | `urn:nir:stato:regio.decreto:1942-03-16;262` | **annex 2** (`:2~art2043`). Annex 1 is a different text with its own article numbering (the general provisions on the law; `:1~art12` answered) | the decree's own article 1 is the approval formula; two annexes each restart at article 1, so the article number alone is not a key |
| Criminal code | `urn:nir:stato:regio.decreto:1930-10-19;1398` | **annex 1** (`:1~art575`) | inserted articles are addressed without a hyphen (`~art613bis`) and shown as "Art. 613-bis" |
| Code of civil procedure | `urn:nir:stato:regio.decreto:1940-10-28;1443` | **annex 1** (`:1~art100`) | same pattern as the criminal code |
| Code of criminal procedure | `urn:nir:stato:decreto.del.presidente.della.repubblica:1988-09-22;447` | in the act itself (the default answer is article 1 of the code; `:1~art1` is HTTP 404) | not an annex, unlike the other three codes |

Points that hold for all of them (V by probe):

- URN grammar from the specification: `urn:nir:<autorità>:<tipo>:<data>;<numero>[:<allegato>]~art<n>` plus `@originale` or `!vig=yyyy-mm-dd`. A request for a code article without the annex number is HTTP 404.
- Point in time works at an arbitrary date: `!vig=2000-01-01` returned the version valid from 1991-05-13 to 2011-10-12; `@originale` returned the 1931 version.
- The article HTML carries editorial marks that are not law text: double round brackets around inserted or replaced words, note numbers in brackets, and an "AGGIORNAMENTO" block under the article. Conversion must remove them before hashing, before quote checks (G3-2) and before lexical indexing, or mark them so that they are ignored.
- In the three codes that are annexes, an article arrives as plain text: number, heading in brackets, body, with no mark-up for paragraphs. The code of criminal procedure is marked up (article number, heading, numbered paragraphs). The Constitution's articles have a number and no heading. One heading rule will not fit all five.

Not verified: the Constitution's transitional and final provisions (roman numbering); the books, titles and chapters as delivered in the Akoma Ntoso export; whether the implementing provisions of each code are separate acts on Normattiva (from memory they are). See the last section.

### A.6 Corte di Cassazione — for the file only (out of v1 by owner decision)

The Court's own legal notes, `https://www.cortedicassazione.it/it/note_legali.page`, section "Condizioni di utilizzo del sito SentenzeWeb" (V):

- Use is allowed "per finalità di studio, aggiornamento professionale e cultura personale, ma comunque non commerciali escludendosi qualsiasi scopo comportante un utile economico, sia diretto che indiretto".
- "i documenti presenti nella banca dati SentenzeWeb si possono utilizzare soltanto per uso proprio; è vietata la diffusione con qualsiasi mezzo, anche gratuita, dei documenti presenti nella predetta banca dati, la loro riproduzione nonché l'elaborazione ed il loro reimpiego, anche con sistemi di Intelligenza Artificiale."
- "È inoltre inibito agli utenti di effettuare "accessi massivi" alle decisioni rese pubbliche sul sito web effettuato con strumenti di estrapolazione elettronica (cosiddetti "spider")."
- Personal data: use of some data "possono essere soggette [...] a condizioni diverse quali il consenso delle persone fotografate, riprese o citate". The page cites the privacy code for all site content.
- The SentenzeWeb host itself reset the connection again today (no page read there).

Verdict for the file: **not admitted for any use.** The terms name commercial purpose, reuse with AI systems and mass access, and forbid each. Nothing is planned on it.

## Part B. Public benchmarks

### B.0 Suitability rules (D-32) applied

A set is **suitable** only when all four hold: (1) Italian text; (2) terms read on the primary page allow evaluation use; (3) queries with relevance judgements, or questions with a key whose supporting text can be put in a searchable corpus; (4) not only classification or entity tagging.

| Set | (1) | (2) | (3) | (4) | Result |
|---|---|---|---|---|---|
| JuriFindIT | yes | **unclear for a commercial operator** (NC) | yes | yes | suitable in substance; admission is owner decision B-1 |
| EUR-Lex-Sum, Italian | yes | yes | no (documents and summaries, no queries) | yes | auxiliary; derived probe S |
| MultiEURLEX, Italian | yes | yes | no | no | auxiliary; derived probe T |
| LEXTREME Italian tasks | yes | mixed | no | no | auxiliary; not used |
| Police commissioner banks | yes | no (NC-ND) | key not confirmed; no supporting provision known | yes | not admitted |
| ITALIC | yes | yes (MIT) | questions with keys, but no legal category and no supporting text | yes | not used |

### B.1 MultiEURLEX

| | Finding | Mark |
|---|---|---|
| Authors | Chalkidis, Fergadiotis, Androutsopoulos (EMNLP 2021) | V |
| Primary pages | `https://huggingface.co/datasets/coastalcph/multi_eurlex` (authors' card); `https://doi.org/10.5281/zenodo.5363165`; code at `github.com/nlpaueb/multi-eurlex` | V |
| Licence | Card: "We provide MultiEURLEX with the same licensing as the original EU data (CC-BY-4.0)". Zenodo record: `cc-by-4.0`, open access | V |
| Languages | 23 EU languages; Italian is one of the seven with the full training set | V |
| Italian size | 55,000 train, 5,000 development, 5,000 test | V |
| Task | multi-label topic classification with EuroVoc concepts; label sets at levels 1, 2, 3 and the original assignment | V |
| Split method | chronological: "training (55k, 1958-2010), development (5k, 2010-2012), test (5k, 2012-2016) subsets, using the English documents"; the same 5,000 test documents in all languages | V |
| Identifiers | `celex_id` per document (sector 3 base acts, 10 characters) | V |
| Text included | yes, full text per language, HTML mark-up stripped | V |
| How it is obtained | one archive only: `data/multi_eurlex.tar.gz`, 2.77 GB, all languages, with `train.jsonl`, `dev.jsonl`, `test.jsonl` (rows: `celex_id`, `text` per language, `eurovoc_concepts` per level). Zenodo holds the same file (md5 `9f7beeff307418146356cd259b622a2c`) | V |
| Dataset viewer on the authors' repository | **not available**: the repository is script-based ("Dataset scripts are no longer supported"); no Parquet branch exists; `/splits`, `/size`, `/parquet` fail. The second authors' repository `nlpaueb/multi_eurlex` is script-based too | V |
| Italian text length | development: mean 9,000 characters, median 2,942, maximum 335,740. Test: mean 12,763, median 3,492, maximum 1,404,333 | V on the mirror below |

**Identifier lists of the dev and test splits without document text.** Three routes:

| Route | What it reads | Source status | Transfer |
|---|---|---|---|
| (a) Parquet column projection on `mteb/eurlex-multilingual` (`it/validation-*.parquet` 18.9 MB, `it/test-*.parquet` 27.1 MB; columns `id`, `text`, `label`; `id` is the CELEX number, checked on six rows) | footer and the `id` column only, by HTTP range requests | a third-party mirror, not the authors' copy; counts match the authors' card (5,000 and 5,000) | some tens of KB (E) |
| (b) Stream the authors' archive and keep `celex_id` of `dev.jsonl` and `test.jsonl` only; never write text to disk | whole archive passes through memory | authors' own file; clean under D-22 | 2.77 GB |
| (c) Year rule with no download: every sector-3 CELEX number with year 2010 to 2016 counts as a possible member | nothing | derived from the authors' stated split years | none; a superset, so it over-excludes |

Recommendation: route (b) in plan 10-02, because a probe built later needs the Italian dev and test text from the same file anyway and D-22 asks for the authors' copy. Route (a) is the cross-check and the fallback. Assert the year rule on the result: development ids in 2010 to 2012, test ids in 2012 to 2016.

**Cost of scoring as a classification task:** not relevant (no arm is a classifier). **Verdict: auxiliary.** A derived retrieval probe is possible (probe T, section C.2) and is weak.

### B.2 LEXTREME

Authors: Niklaus, Matoshi, Rani, Galassi, Stürmer, Chalkidis (2023). Primary page: `https://huggingface.co/datasets/joelniklaus/lextreme` (V). The collection's own card says `cc-by-4.0` in its header and "[More Information Needed]" under licensing; each task keeps its source's licence. It is script-based, so it has no viewer. All tasks are classification or token classification (V, card: "11 single-label text classification tasks, 5 multi-label text classification tasks and 5 token-classification tasks").

Tasks with Italian data (V, each task's own card unless marked):

| Task | Source and content | Licence on the task's card | Italian size (train / validation / test) | Type |
|---|---|---|---|---|
| MultiEURLEX, levels 1 to 3 | EU acts, B.1 | CC BY 4.0 | 55,000 / 5,000 / 5,000 documents | multi-label topic |
| Swiss Judgment Prediction | Swiss Federal Supreme Court decisions written in Italian | card text CC-BY-4.0; repository tag `cc-by-sa-4.0` (they disagree) | 3,072 / 408 / 812 | binary outcome |
| Swiss criticality, law area, judgment prediction XL (later additions to the loader) | same court | not read | not read (U) | single-label |
| Online Terms of Service (two configurations) | 25 consumer contracts, translated versions | card text "cc-by-nc-2.5"; repository tag `other` | 4,806 / not returned / 1,057 sentences | unfairness level; clause topics |
| Covid-19 Emergency Event | Italian emergency legislation of 2020, sentence level | "Creative Commons Zero v1.0 Universal" | 742 / 93 / 93 sentences | multi-label event |
| MAPA (coarse, fine) | 12 EUR-Lex documents | CC BY 4.0 | 1,411 / 162 / 550 sentences (9 / 1 / 2 files) | entity tagging |

**Verdict: auxiliary, and not used.** None has queries, and none can be made into a retrieval probe that says something about the site: Swiss law is not Italian law, the contract set is non-commercial and tiny, the Covid and MAPA sets are sentence-level labels. MultiEURLEX is handled on its own in B.1. Reporting a LEXTREME score "next to a model arm" (D-32) would need a classifier head trained per model; no plan should spend on that.

### B.3 Italian bar and law exam sets

| Candidate | Publisher, primary page | Finding | Mark |
|---|---|---|---|
| Bar exam (esame di abilitazione forense) | Ministry of Justice, decree of 3 September 2026 on `giustizia.it` | Two written papers (an opinion and a court document) on themes "formulati dal Ministero della giustizia", then an oral test. **No multiple-choice part, no question bank, no answer key** | V (ministry page, read through a fetch summary) |
| Magistrate competition | Ministry of Justice | three written essays (civil, criminal, administrative law) and an oral test; no multiple-choice stage | V2 (search results; the ministry page was not read) |
| Notary competition | Ministry of Justice | not checked on a primary page. From memory an early computer-based preselection with a public bank was abolished years ago | U |
| Schools for the legal professions, admission test | Ministry of Universities | a national test of 50 multiple-choice questions in five law subjects exists; past papers are on some universities' sites; official keys and reuse terms were not found | V2 |
| Police commissioner competitions, preselection bank | Polizia di Stato, `https://www.poliziadistato.it/articolo/14163ef9e9add900905920150` (2023 competition) and earlier ones | **Official and public.** "la banca dati dei 5000 quesiti oggetto della prova preselettiva", one PDF of 2.5 MB. Site footer licence: Creative Commons **BY-NC-ND 2.5 Italy** | V |
| Same bank, details | | five law subjects with 1,000 questions each | V2 |
| Same bank, details | | whether the PDF marks the correct answer; whether a question cites its governing provision | U (the PDF was not opened) |

Packaged sets:

| Set | Publisher | Terms | Size | Legal content | Mark |
|---|---|---|---|---|---|
| ITALIC | CRISP, University of Milano-Bicocca (`Crisp-Unimib/ITALIC`; Zenodo 14725823; NAACL 2025) | MIT | 10,000 multiple-choice questions taken from public competition papers | 12 categories; none is law. The nearest is `civic_education`, 973 questions. No provision is cited (no such column) | V |
| Mult-IT (a CALAMITA task) | Rinaldi and others, CLiC-it 2024 | no licence stated on the paper page; no public repository found | "over 110,000" multiple-choice questions from preparation quizzes for university entrance and public-sector exams | topics include law according to a search summary | V2 |
| Italian law exam set on Hugging Face | — | — | none found | — | searches below |

Out-of-date risk, for any such bank: questions are written against the law of their year (2010 to 2023 for the police banks). A key can be wrong today after a reform. No bank found gives the provision behind the key, so every question would need a lawyer to attach a supporting article before it could be a retrieval item.

**Verdict: nothing enters.** The police banks fail D-22 (non-commercial and no derivatives). ITALIC passes on licence and fails on substance. Building retrieval items from an exam bank would be new golden-set work by the lawyer, not a public benchmark.

### B.4 Other Italian legal retrieval and question-answering sets

#### JuriFindIT — the one real set

| | Finding | Mark |
|---|---|---|
| Authors | Dalla Noce, Colla, Farhang Doust, De Mattei, Bacciu. "JuriFindIT: an Italian legal retrieval dataset", Findings of EACL 2026, pages 4223–4241 | V (ACL Anthology) |
| Primary page | `https://huggingface.co/datasets/jurifindit/JuriFindIT` (the paper links to it) | V |
| Licence | card header: `license: cc-by-nc-sa-4.0`. No licence wording was found in the paper's text | V |
| Language, task | Italian; statutory article retrieval: a question, and the list of all relevant units | V |
| Corpus | 23,617 rows (the card and paper say 23,458 articles "excluding synthetic root nodes") from 159 documents; fields `id`, `file_name`, `path`, `content`, `reference`. 37.7 million characters in total (mean 1,595, median 482) | V |
| Documents | 60 documents typed as Italian acts (state acts, ministerial decrees and authority provisions), 49 EU acts, 50 guidance and soft-law documents (guidelines, circulars, communications, FAQs). **The Constitution, the civil code, the criminal code and both procedure codes are among them**, together with the privacy code, the two anti-money-laundering decrees, the banking and finance consolidated acts, the public procurement code of 2023, the digital administration code and others | V (identifier list from the viewer's statistics answer, no text read) |
| Questions | 895 written by four legal professionals: 574 civil code, 144 criminal law, 108 anti-money laundering and counter-terrorism, 69 privacy | V |
| Splits | `questions`: train 716, validation 179 (a random 80/20 split). **No test split is published.** `synthetic`: 21,457 rows holding 169,301 generated questions | V |
| Relevant units per question | mean 4.5, median 1, maximum 292 (train) and 128 (validation) | V |
| Text included | yes, corpus and questions, in Parquet; the viewer works | V |
| Authors' stated limits | "all questions and their relevant documents were annotated by a single team of experts from the same company"; relevant articles "were not cross-verified by independent experts"; four areas only | V (paper) |
| Date of the law texts | not stated. The list holds acts dated 2024, so the snapshot is from 2024 or later | E |
| Published baselines on the validation split | BM25 Recall@5 43.0; Qwen3-Embedding-8B 74.9; the authors' fine-tuned model 76.0 | V (card) |
| Authors' model | `jurifindit/DAR-legal-it`, fine-tuned from `Snowflake/snowflake-arctic-embed-m-v2.0` on the training questions plus synthetic questions; no licence on its repository metadata | V |

**Suitability:** it meets rules (1), (3) and (4). Rule (2) is the problem. CC BY-NC-SA 4.0 allows use that is not "primarily intended for or directed towards commercial advantage or monetary compensation". Scoring the retrieval of a site that will be sold is close to that line. The wording does not clearly cover it. Under D-22 an unclear use is not used. So: **not admitted for `eval` until the owner decides (B-1); never admitted for `train` or `serve`.** The law texts in it are public; the questions and judgements are the authors' work.

**If admitted, the parts under D-34:** public-test is the authors' validation split (179 questions; the split their paper reports). Public-dev is the authors' training split (716 questions). The set ships no test split, so this division is made once and registered. One corpus serves both parts.

**What it can show:** article-level retrieval of Italian statute law from questions a practitioner wrote, including the four codes. This is the site's main task. **What it cannot show:** refusal (no unanswerable items), versions and point in time, case law, citation quality. One annotation team, no second opinion.

**Cost of scoring, in memory:** about 9.4 to 10.5 M tokens for the corpus (E, at 3.6 to 4.0 characters per token), queries negligible. Per candidate at the prices of `EMBEDDING-EVAL.md`: `text-embedding-3-small` about $0.20; `bge-m3` and Qwen3 about $0.10 each; `voyage-law-2` and `voyage-4-large` about $1.20 each; all five about $2.80.

#### EUR-Lex-Sum

| | Finding | Mark |
|---|---|---|
| Authors | Aumiller, Chouhan, Gertz (2022). Primary page `https://huggingface.co/datasets/dennlinger/eur-lex-sum` | V |
| Licence | header: `cc-by-4.0`. Card text: "Data from the EUR-Lex platform is available under the CC-BY SA 4.0 license. We redistribute the dataset under the same license." The two disagree. EUR-Lex's own notice says CC BY 4.0 for summaries (A.3). Either reading allows evaluation | V |
| Content | per language: an EU legal act (`reference`), its official human-written summary (`summary`), `celex_id` | V |
| Italian part | `data/italian/train.json` 97.4 MB, `validation.json` 26.5 MB, `test.json` 26.6 MB | V |
| Splits | validation 187 and test 188 acts, the same acts in all 24 languages, assigned at random; the rest is language-specific training data. "no exactly matching reference or summary exists" across splits | V |
| Italian training count | not on the card | U |
| Access | script-based, no viewer; a Parquet conversion branch exists (`refs/convert/parquet/italian/...`) | V |
| Known limit | some summaries cover several acts; only the longest act was kept | V |

**Verdict: auxiliary** (no queries). A derived probe is sound: probe S in C.2.

#### Others found

| Set | What it is | Terms | Why not used | Mark |
|---|---|---|---|---|
| `AndreaSimeri/Italian_Civil_Code` (Tagarelli, Simeri, 2022) | the civil code's articles, lower-cased and cleaned, for article-identification experiments | Apache-2.0 | a processed corpus, no questions with judgements; the text is not the consolidated official form | V |
| `disi-unibo-nlp/clash-of-leges` | items built from Constitutional Court decisions; has a `retrieval` configuration of 275 rows | **no licence on the card** | not admitted without a stated licence; its documents are Tier D's source | V |
| `itacasehold/itacasehold` (Licari and others, ICAIL 2023) | 1,101 administrative-court judgments with their official holdings | Apache-2.0 on the card | summarisation; administrative courts are out of v1 and the source offers no bulk full texts (`CORPUS.md` 2.4) | V |
| LegalITA (`github.com/Aptus-AI/LegalITA`) | 107 case-law reasoning tasks on Cassazione decisions, scored by model judges | code MIT, task files CC BY 4.0; data sent on request by e-mail | Cassazione is out of v1; not retrieval with judgements; needs an e-mail request | V2 (repository page through a summary) |
| "Evaluating LLMs on Explicit Knowledge of Italian Legal Concepts" (Proietti, Passaro, Lenci, NLLP 2026) | three tasks on knowledge of legal concepts | not on the paper page | closed-book knowledge of a model, not retrieval; no data link found | V2 |
| Semi-synthetic civil-code query and passage pairs (Proietti, Passaro, Lenci, CLiC-it 2025) | generated queries for civil-code articles | not read | synthetic; not a benchmark | V2 |
| `rcds/swiss_doc2doc_ir` | Swiss decisions with the laws and rulings they cite; 8,306 in Italian | card text CC-BY-4.0, tag `cc-by-sa-4.0` | Swiss law; document-to-citation task | V |
| MLEB, MTEB legal tasks | — | — | MLEB has no Italian set (`CORPUS.md`, V). On the MTEB organisation only two Italian legal sets were found, both classification (`mteb/ItaCaseholdClassification`, `mteb/eurlex-multilingual`) | V for what was found; absence not proven |
| CALAMITA legal tasks | argument mining on tax decisions (AMELIA); a driving-licence quiz | — | not retrieval; not the site's domain | V2 |

Searches made (2026-11-28): web searches for an Italian legal retrieval dataset with relevance judgements; Italian legal question answering and multiple-choice sets; ITALIC; Mult-IT; CALAMITA legal tasks; an Italian bar-exam benchmark; the official bar, magistrate, police and legal-school question banks. Hugging Face dataset search for: JuriFindIT, "italian legal retrieval", "italian law", "diritto", "concorsi quiz", "codice civile", ITALIC, Mult-IT, eur-lex-sum, LegalITA, swiss_doc2doc, ita-casehold, "legal italian", clash-of-leges, "legalbench italian", multi_eurlex, eurlex-multilingual. Beyond the rows above, nothing was found.

## Part C. Planning inputs

### C.1 Which sets enter the public class (D-45)

| Set | Class | Reason |
|---|---|---|
| JuriFindIT | **public class, if and only if decision B-1 admits it** | the only set that meets the task; licence unclear for this use |
| EUR-Lex-Sum, probe S | **public class, labelled derived** | human-written queries in spirit, one known relevant act, own dev and test splits |
| MultiEURLEX, probe T | **reported only, never in the verdict** (decision B-3) | keyword-to-topic ranking is far from the site's task; a configuration tuned for questions may rightly lose on it; circular for EuroVoc arms |
| LEXTREME tasks | not used | B.2 |
| Exam banks, ITALIC, the others of B.4 | not used | B.3, B.4 |

**Plain statement for the record.** If B-1 is answered "no", no public set is suitable without derivation. The public class then holds probe S alone in the verdict: 188 test queries, EU legislation only, document level, retriever stack only. It says nothing about national law, article-level retrieval, refusal or versions. Those rest on the own golden set and its human-reviewed part. The scorecard must print this limit next to the public class result.

### C.2 Derived probes (D-33)

Both probes share one in-memory index per part, are labelled **derived** in every record, and measure the retriever stack only (embedding, lexical, fusion, rerank). They say nothing about chunking rules, terminology stages, the prompt or any site setting.

**Index, per part.** Documents: the Italian texts of the MultiEURLEX split and the EUR-Lex-Sum `reference` texts of the same part, one copy per CELEX number (the EUR-Lex-Sum copy wins). Each document is cut to its first 8,192 tokens, split into 512-token pieces with a plain splitter, and scored by its best piece. The cut keeps cost bounded and is the same for every arm.

**Parts (D-34).** Public-dev: MultiEURLEX development split and EUR-Lex-Sum validation split. Public-test: the two test splits. **Cross-set rule:** an act can be in one set's development part and the other set's test part (EUR-Lex-Sum splits at random, MultiEURLEX by year). A CELEX number found in any test part is test everywhere: it leaves every public-dev index and query list, and the count is recorded.

**Probe S, summary to act (known item).**
- Query: taken mechanically from the `summary` field. Drop every line that contains an act number (a number/year or year/number pair) or a CELEX string, so the query cannot match by identifier. Keep the first 96 tokens, cut back to the last sentence end. Drop the query if fewer than 20 tokens remain; record the count.
- The rule is developed and checked on EUR-Lex-Sum's own Italian training samples only, which belong to no public part. I did not open any summary; the rule above is a proposal for that check.
- Relevant: the one act with the same `celex_id`.
- Size: at most 187 public-dev and 188 public-test queries.
- Metrics: doc@1, doc@10 (primary), MRR@10.
- Shows: whether a stack finds the right Italian EU act from a plain-language description among about 5,000 other acts. Does not show: question answering, article-level retrieval, national law, refusal.
- Power: with about 188 paired queries, differences under about 6 points of doc@10 will read "no difference shown" (E).

**Probe T, descriptor to acts (topic).**
- Query: the Italian descriptor of a EuroVoc concept, as given in the authors' `eurovoc_descriptors.json`, nothing added.
- Concepts: from the original assignment (`all_levels`), those with 5 to 50 relevant documents in the part; a seeded sample of 300 per part.
- Relevant: every MultiEURLEX document of the part annotated with the concept. EUR-Lex-Sum documents carry no labels and are left out of this probe's ranking.
- Metrics: nDCG@10 (primary), Recall@100.
- Shows: topical ranking of Italian EU acts from a one-to-four-word term, with relevance assigned by the Publications Office. Does not show anything about questions. Label assignment is sparse, so unlabelled relevant acts count as misses.
- Why it is weak: the query is a thesaurus term, not a user question; and it is circular for every arm built from EuroVoc (C.4).

**A title-to-body probe was considered and rejected:** EU acts of 2010 to 2016 include very many routine regulations with identical titles, so a title does not identify one act.

### C.3 Embedding cost per candidate

Token counts are estimates (E) at 3.6 to 4.0 characters per token and are upper bounds before the 8,192-token cut. Prices are those of `EMBEDDING-EVAL.md` ($0.02, $0.01, $0.12, $0.12, $0.01 per million tokens).

| Index | Tokens (upper bound) | `3-small` | `bge-m3` | `voyage-law-2` | `voyage-4-large` | Qwen3 | All five |
|---|---|---|---|---|---|---|---|
| Public-dev (MultiEURLEX development 11 to 12.5 M + EUR-Lex-Sum validation up to 7.4 M) | up to 20 M | $0.40 | $0.20 | $2.40 | $2.40 | $0.20 | $5.60 |
| Public-test (MultiEURLEX test 16 to 17.7 M + EUR-Lex-Sum test up to 7.4 M) | up to 25 M | $0.50 | $0.25 | $3.00 | $3.00 | $0.25 | two stacks only: at most $3.50 |
| JuriFindIT corpus (if admitted) | about 10 M | $0.20 | $0.10 | $1.20 | $1.20 | $0.10 | $2.80 |

With the cut, the public-dev and public-test figures should fall to roughly half (E; the median document is under 1,000 tokens, the long tail is what the cut removes). Voyage's free allowance may cover the Voyage columns (`EMBEDDING-EVAL.md`, V there). Reranker cost on these probes is not priced here; the rerank prices are not in `EMBEDDING-EVAL.md` (U).

Proposed caps, each separate from the $32 and each a new resource for the owner: public-dev probes $6; JuriFindIT in memory $3; public-test parts in the scorecard $4.

### C.4 Circular readings (D-36)

| Arm | Probe | Reading |
|---|---|---|
| EuroVoc terminology expansion, its dense variant, a lexical dictionary built from EuroVoc | probe T | **circular, not read**: the queries are EuroVoc descriptors |
| The same EuroVoc arms | probe S, JuriFindIT | read |
| IATE or TESEO arms | probe T | read; a different resource. Record that the three thesauri overlap in vocabulary |
| `jurifindit/DAR-legal-it` (if the models research lists it) | JuriFindIT, both parts | **not read**: it was trained on the public-dev questions and on synthetic questions for the corpus, and its authors' reported results and ablations use the public-test questions |
| A model fine-tuned by this phase (D-39) | all public probes | read, because D-35 and D-39 keep every public document out of its training pairs; the pair builder asserts it |
| Encoders pre-trained on EUR-Lex collections | probes S and T | read, with a note: exposure in pre-training cannot be ruled out |
| Any arm | a probe whose queries were written after seeing that arm's results | not read (does not arise if the rules are registered first) |

### C.5 The overlap rule in the corpus split (D-35)

**Lists needed, before plan 10-02 task 3 writes the split:**

| List | Entries | Key | How to get it without document text |
|---|---|---|---|
| MultiEURLEX development and test | 5,000 + 5,000 | CELEX, sector 3 | B.1 route (b), route (a) as cross-check |
| EUR-Lex-Sum Italian validation and test | 187 + 188 | CELEX | stream the two authors' files (26.5 MB each) and keep `celex_id` only, or read that column alone from the Parquet conversion branch |
| JuriFindIT documents (if B-1 or B-2 says so) | 159 | Akoma-Ntoso-style name: jurisdiction, type, issuer, date, number | already in the viewer's statistics answer, with no text |

All lists together are about 10,500 identifiers, well under 1 MB. They are public facts and may be kept with the scripts; they hold no text.

**How the split step consumes them:**

1. `finalize.py` loads the lists into `work/public-ids.json` (set, part, key).
2. Keys are normalised. A Tier C file is the latest consolidated version, whose CELEX is in sector 0 with a date suffix; its base act in sector 3 is the key. A national act's URN:NIR is compared with the JuriFindIT name by type, date and number.
3. Every group whose key is in a list is marked `no_train`. The mark is carried across implementing pairs, because a pair shares a split.
4. Alignment with D-34: a group whose key is in a **test** part goes to TEST; a group in a development part only goes to DEV or TEST. Otherwise golden DEV items about a public-test document would be used for tuning.
5. The remaining groups are split with the seed as before to reach about 60/20/20.
6. Asserts: no `no_train` group has split `train`; no public-test group has split `dev`. The record gives, per tier and per set, the number of marked groups and the resulting shares.
7. The manifest header of plan 10-02 stays as it is. The marks go to a side file `work/public-overlap.json` and the counts to the record.

The same lists feed the fine-tuning pair builder (D-39), which asserts for each pair that its document is in no list.

**How many documents are likely affected (E; exact only after the intersection):**

- Tier C, 20 fixed acts: the EU acts that Tier A acts implement are concentrated in 2010 to 2016, the years of the MultiEURLEX development and test splits (data protection, procurement, consumer rights, anti-money laundering, markets). Expect 8 to 14 of 20.
- Tier C, 40 random acts: 6 to 10 if drawn from all acts. **Zero if the random draw excludes the listed CELEX numbers, which is the recommended choice**; the draw then reads identifier lists only.
- So Tier C: about 8 to 14 of 60 with the recommended draw, 14 to 24 without it. DEV and TEST together hold 24 Tier C groups, so the marked acts fit, but they will fill most of the DEV and TEST places of Tier C. TRAIN and DEV/TEST then differ by period inside Tier C. The record must say so.
- National acts through pairs: each marked EU act takes its implementing national act out of TRAIN. Expect 4 to 6 of the large Tier A acts.
- With JuriFindIT in the lists: the Constitution, all four codes and up to ten of the other large Tier A acts are marked, so up to 15 of 17 Tier A groups. Tier B: 0 to 3 of 300.

**Consequences the planner must handle:**

- `GOLDEN-SET.md` section 2 asks for at least three large acts in each split, TRAIN included. With JuriFindIT marked, TRAIN's large acts must come from Tier A acts outside its list. Large consolidated acts that are **not** in the JuriFindIT list as read today (V): the administrative procedure law of 1990, the consumer code of 2005, the workplace safety decree of 2008, the local authorities act of 2000, the administrative trial code of 2010, the environmental code of 2006, the insolvency code of 2019, the two main tax assessment and VAT decrees of 1972 and 1973. This is an input to owner decision 6 (the Tier A list).
- Plan 10-03's subset says "all of the Constitution and one code" from TRAIN groups. With JuriFindIT marked that cannot hold; the subset becomes "the Tier A acts assigned to TRAIN".
- The choice of public sets must be final before plan 10-02 task 3. Adding a set later means a new split, a new manifest and a new golden set.

### C.6 Proposed registered rules (text for `10-GATES.md`)

**GP. Public sets and derived probes.** Registered before any benchmark file is opened. Common definitions as at the top of this file; seed 20261128 for every sample.

| Rule | Criterion |
|---|---|
| GP-1 suitability | The four conditions of D-32 are applied as in `BENCHMARKS.md` B.0 and the result is fixed: suitable, JuriFindIT (used only if the owner's recorded decision admits it); auxiliary with a derived probe, EUR-Lex-Sum (probe S) and MultiEURLEX (probe T); not used, every other set named there. A set not in this list is not opened |
| GP-2 source and register | Each set is taken from its authors' repository at a recorded revision. Its register row (D-23) is complete before the first file is read: page, licence wording, date read, files, hashes, admitted uses. No benchmark file, probe file or identifier-to-text mapping is committed |
| GP-3 parts | Public-dev: MultiEURLEX development split, EUR-Lex-Sum validation split, JuriFindIT training questions. Public-test: MultiEURLEX test split, EUR-Lex-Sum test split, JuriFindIT validation questions. A CELEX number found in any test part is test in every set and is removed from every public-dev index and query list; the count is recorded |
| GP-4 no overlap with TRAIN | The corpus split marks every group whose key is in a public identifier list and asserts that none has split `train` and that no public-test group has split `dev`; pairs carry the mark. The fine-tuning pair builder asserts for each pair that its document is in no list. Counts per tier and set are recorded |
| GP-5 probe index | Per part, one in-memory index: Italian texts of the part, one copy per CELEX number, each cut to its first 8,192 tokens, split into 512-token pieces, document score equal to the best piece. The same index for every arm. No database connection |
| GP-6 probe S | Query built from the summary by the fixed rule (lines with an act number or CELEX string dropped; first 96 tokens to the last sentence end; under 20 tokens dropped). The rule is checked on EUR-Lex-Sum's own training samples only and frozen by a commit before any public-dev arm runs. Relevant: the act with the same CELEX number. Metrics: doc@1, doc@10, MRR@10; primary doc@10 |
| GP-7 probe T | Queries: Italian descriptors of 300 EuroVoc concepts per part, sampled with the seed from concepts of the original assignment that have 5 to 50 relevant documents in the part. Relevant: MultiEURLEX documents of the part annotated with the concept. Metrics: nDCG@10, Recall@100; primary nDCG@10. Reported only; it never enters a verdict |
| GP-8 JuriFindIT (only if admitted) | In memory on the authors' corpus as shipped, one unit per row. Relevant: the listed units. Metrics: Recall@5, Recall@20, Recall@100, nDCG@10, MRR@10; primary Recall@20. Arm comparisons read the training questions only. The validation questions are read only by the scorecard |
| GP-9 reading | For each arm against the reference: the paired difference of the primary metric with its interval, stated as shown better, shown worse or no difference shown. A derived probe is labelled derived and "retriever stack only" in every table. An arm is never selected on a derived probe alone |
| GP-10 circular cells | Fixed list as in `BENCHMARKS.md` C.4. A circular cell is printed as "circular, not read" and carries no number |
| GP-11 spend | Public-dev probes at most $6.00; JuriFindIT in memory at most $3.00; public-test parts at most $4.00. Tokens are counted before each paid call; the call that would cross a cap is refused and the arm is recorded "not run (cap)" |
| GP-12 test parts | Public-test documents are embedded and public-test queries are scored only by the scorecard plan, after its registration. JuriFindIT has one corpus for both parts, so there only the validation questions are held back. Each read is one line in `eval/decisions/test-split-ledger.jsonl` (D-47). At most the same two reads as golden TEST v1 |
| GP-13 public class in the verdict | The public class of the scorecard is probe S on its test part and, if admitted, JuriFindIT on its validation questions. "Worse beyond the noise band" on a public set means shown worse on its primary metric. The record states what the class does not cover (national law, unless JuriFindIT is in; article level; refusal; versions) |

Expectation written in advance: with about 180 to 190 paired queries per public set, differences under about 6 points of the primary metric will read "no difference shown". That is a valid outcome.

Open design point for the scorecard plan, not settled here: in memory, the "legal configuration" on a public set is only its retriever-stack part. To test the whole configuration on JuriFindIT (terminology stage, structure rules, prompt), its corpus would have to be ingested into a separate organisation of the pre-launch project and the harness run on the site. That is the more faithful reading and the heavier one (about 10 M tokens per embedding profile, and the non-commercial text would sit in the database). Recommendation: in memory for arm comparisons; decide the site-level run when B-1 is answered.

### C.7 The lawyer reviewer and public sets

- **Derived probes: nothing.** They are mechanical. Anyone who reads Italian can look at 20 public-dev queries of probe S to confirm that the cut text still reads as a description and holds no act number.
- **JuriFindIT, if admitted: about one to two hours.** The law texts have no stated date and the judgements were not cross-checked. The reviewer reads a seeded sample of 30 public-dev questions with their listed articles and marks any whose articles are no longer the governing provision. The share is recorded as the set's stale rate. The reviewer does not see public-test questions. Nothing in the set is edited; an item found stale stays and the rate is reported with the result.
- The reviewer is not asked to map exam-bank questions to provisions. That would be golden-set work.

### C.8 Owner decisions opened by these findings

| # | Decision | Options | Recommendation |
|---|---|---|---|
| B-1 | JuriFindIT under CC BY-NC-SA 4.0 for private evaluation | (a) write to the authors for permission to use it for internal evaluation of a commercial product, and use it only with their written yes; (b) decide that private evaluation is non-commercial use and admit it now; (c) do not use it | (a). It costs one e-mail from the owner. Until the answer, it is not admitted. It is never used for training or shown on the site |
| B-2 | Keep the corpus split safe for a later yes on B-1 | (a) mark the JuriFindIT documents as "never TRAIN" in the split now; (b) do not mark, and accept a new split and a new golden set if B-1 becomes yes later | (a). The cost is that the Constitution and the four codes are DEV or TEST only, so the first in-memory experiment and any fine-tuning never see a code. Under the plan as it stands about 40% of Tier A would be outside TRAIN anyway |
| B-3 | Probe T (MultiEURLEX descriptors) in the scorecard verdict | (a) reported only; (b) in the verdict; (c) not built | (a). It is cheap once probe S's index exists, and it must not be able to veto a configuration tuned for questions |
| B-4 | Spend caps for public sets | public-dev probes $6; JuriFindIT in memory $3; public-test parts $4 (new resources, outside the $32) | approve as listed |
| B-5 | Constitutional Court text (CC BY-SA 3.0) in fine-tuning pairs | (a) leave Tier D out of training pairs; (b) include it and accept that share-alike may reach the model | (a) |
| B-6 | The Tier A list (existing decision 6), now with a constraint | if B-2 is (a), at least three large acts for TRAIN must come from outside the JuriFindIT list (C.5 names candidates) | planner's list with this constraint, shown to the reviewer |
| B-7 | Random part of Tier C | (a) draw the 40 random EU acts from CELEX numbers outside the public lists; (b) draw from all and let the overlap rule move them | (a) |

## Register rows this note supports (D-23)

| Resource | Source page | Licence as read | Date read | `eval` | `train` | `serve` |
|---|---|---|---|---|---|---|
| Normattiva open data | `dati.normattiva.it/Dati-disponibili` | CC BY 4.0 | 2026-11-28 | yes | yes | yes, with attribution and the "non autentico" note |
| EUR-Lex legal documents and consolidated texts | `eur-lex.europa.eu/.../legal-notice.html` | reuse allowed; CC BY 4.0 for consolidated texts | 2026-11-28 | yes | yes | yes, with attribution and note of changes |
| Corte costituzionale open data | `dati.cortecostituzionale.it` | CC BY-SA 3.0 | 2026-11-28 | yes | unclear: not used (B-5) | owner decision 5 |
| Gazzetta Ufficiale | `www.gazzettaufficiale.it` | reproduction allowed with source and "non autentico e gratuito" | 2026-11-28 | yes | not assessed | yes; not used |
| Cassazione SentenzeWeb | `cortedicassazione.it/it/note_legali.page` | own use only; no commercial use, no AI reuse, no mass access | 2026-11-28 | no | no | no |
| MultiEURLEX | `huggingface.co/datasets/coastalcph/multi_eurlex` | CC BY 4.0 | 2026-11-28 | yes | excluded by D-34 and D-39 | not applicable |
| EUR-Lex-Sum | `huggingface.co/datasets/dennlinger/eur-lex-sum` | CC BY 4.0 (header) or CC BY-SA 4.0 (card text) | 2026-11-28 | yes | excluded by D-34 and D-39 | not applicable |
| JuriFindIT | `huggingface.co/datasets/jurifindit/JuriFindIT` | CC BY-NC-SA 4.0 | 2026-11-28 | unclear: not used until B-1 | no | no |
| Police commissioner banks | `poliziadistato.it` | CC BY-NC-ND 2.5 IT (site footer) | 2026-11-28 | no | no | no |

File hashes are added by the plan that takes each file.

## Requests made

Single, sequential requests with a generic User-Agent; no registration, no login, no bulk file. Approximate counts per host: `api.normattiva.it` 16 (one collection list, 14 article lookups, one refused `robots.txt`); `dati.normattiva.it` 9 pages and documents; `www.gazzettaufficiale.it` 6; `eur-lex.europa.eu` 5; `publications.europa.eu` 5 (two HEAD, one one-row query, one decision text, one `robots.txt`); `dati.cortecostituzionale.it` 16, of which 12 HEAD requests where 6 would have done (my output filter failed on the first pass and the six were repeated); `www.cortedicassazione.it` 3 and one reset connection on the SentenzeWeb host; `www.poliziadistato.it` 2; `www.giustizia.it` 1; the Hugging Face hub and viewer APIs about 70 small metadata calls; Zenodo 3; ACL Anthology 4 (one paper PDF, read in the scratchpad).

## Not verified

- The Cellar user manual and any request limit it states (U). Only the EUR-Lex reuse page was read.
- Which 40 acts the Normattiva "Codici" collection holds, and how books, titles and chapters appear in its Akoma Ntoso files (U; nothing was downloaded).
- The Constitution's transitional and final provisions and their addressing by URN (U).
- Whether the implementing provisions of the civil code, the code of civil procedure and the code of criminal procedure are separate acts on Normattiva (U; from memory they are).
- Whether every code article has more validity periods than text versions, as article 575 of the criminal code showed. One article was probed.
- The order of members inside the MultiEURLEX archive, and so whether a stream can stop early (U).
- That the mirror `mteb/eurlex-multilingual` holds exactly the authors' development and test identifiers (counts match; six identifiers were looked at). Route (b) settles it.
- The number of Italian training samples in EUR-Lex-Sum and the real token counts of all probe indexes (E in C.3; the build measures them before any paid call).
- The form of EUR-Lex-Sum summaries. Probe S's query rule was written without opening one.
- JuriFindIT: the date of its law texts; how the `path` field names an article; how many of its questions touch each document. The three Swiss additions to LEXTREME were not read.
- Police banks: whether the PDF marks the answers and cites provisions (U); the subjects (V2). The notary competition (U). The magistrate competition and the legal-school test (V2).
- Mult-IT's licence and distribution (V2). LegalITA's terms (V2). The two Proietti papers' data (V2).
- That no further Italian legal retrieval set exists. The searches are listed in B.4; an absence cannot be proven.
- Whether private evaluation by a company is "non-commercial" under CC BY-NC-SA 4.0. This is a legal reading, not a fact I can verify; it is owner decision B-1.
