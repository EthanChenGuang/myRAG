# Phase 11: Finance Domain Site - Research, PART A: authoritative resources

**Researched:** 2026-12-04 (every page below was fetched that day)
**Domain:** finance resources in Chinese, Italian and English: terminologies and taxonomies, corpus sources, public benchmarks, models, third-party data terms
**Scope:** PART A of 2. PART B (`11-RESEARCH.md`) covers the codebase, the eval tools, the splits, validation, security and the environment. This file does not repeat it. No package is installed by this part, so it has no package audit.
**Confidence:** HIGH for wording tagged `[VERIFIED: url]`. MEDIUM for sizes and coverage read on a page. LOW for everything tagged `[NOT VERIFIED]`.

**How to read the tags**

| Tag | Meaning |
|---|---|
| `[VERIFIED: url]` | Read today on that page, which is the maintaining body's or the authors' own page (for a Hugging Face or GitHub resource: the card, README or LICENSE file its authors publish). A quote of under 25 words is given beside it |
| `[VERIFIED: file:lines]` | Read today in this repository, at that file and line range |
| `[NOT VERIFIED]` | Not read on a primary page today (the page failed, is behind a login, or the statement is general knowledge or an estimate). Nothing may be built on it until plan 11-08 reads the page |

**The three uses** (D-24). `eval`: private evaluation, including the in-memory comparison on TRAIN-split documents and the ingest into the finance pre-launch project. `train`: fine-tuning, dictionary mining and any fitted parameter. `serve`: text retrieved for and shown to customers of the commercial site. Verdicts are `admitted`, `not admitted` or `unclear: <what is missing>`. `unclear` means not used for that use (D-24).

**How this research was done.** Licence pages, terms pages, documentation pages, dataset and model cards and repository LICENSE files were read, one request at a time, with a generic User-Agent and no login. No corpus document, benchmark file, taxonomy package or weight file was downloaded. No account was created and no form was sent. No file other than this one was written in the repository; the research cache of the GSD tools was not used because it writes files. One host (`filings.xbrl.org`) answered HTTP 429 to the first plain request; no further plain request was sent to it, and two of its pages were read once each through the session's fetch tool. Section "Tried and failed" lists every page that could not be read.

<user_constraints>
## User Constraints (from 11-CONTEXT.md, the decisions that govern this part)

The full list is in `11-CONTEXT.md` and is copied by PART B. The decisions this file is bound by, verbatim:

### Locked Decisions

- **D-16: Source classes.** Annual reports of listed companies in the three languages (Italian and other EU issuers through ESEF filings, United States 10-K filings through SEC EDGAR, Chinese annual reports), reports of central banks and supervisors (ECB, Banca d'Italia, and the Chinese and United States counterparts the research admits), and public explanatory material on accounting standards. Standards full text (IFRS, OIC, CAS, US GAAP codification) is copyright-sensitive and stays out unless the research finds wording on the standard setter's own page that covers the use. A source is admitted only by D-24.
- **D-17: Licence first.** The download of a source starts only after its licence wording has been read on the source's own page and saved with the date. A wording that forbids reuse or automated access stops that source and is reported. A source with no usable Chinese-language licence leaves the Chinese part to the sources that are admitted; a language left with too little corpus is reported to the owner before the split is written, never filled from an unadmitted source.
- **D-18: Politeness.** Sequential requests, at least 1.0 s apart (slower where the source states a rate), a generic User-Agent unless the source's rules require a declared contact (SEC EDGAR does; that contact is an owner decision and no address is sent without it), 90 s timeout, four retries with backoff, stop on HTTP 429 or a firewall refusal. No registration with an email address without the owner.
- **D-19: Conversion keeps tables.** Sources are converted outside the repository to Markdown that the unified pipeline's in-process plain-text parser reads, with tables kept as tables, so that the table and quantity switches have something to act on. HTML and inline XBRL filings are converted by the corpus scripts. Where a source exists only as PDF, the research decides between a local Docling conversion inside the corpus scripts and leaving the source out; no cloud parser is used and no sidecar host is planned for these waves.
- **D-20: Split by issuer.** The document group is the issuing body (a company with all its years and language versions; a central bank with its report series). Groups are assigned to TRAIN 60%, DEV 20%, TEST 20% (seed 42, stratified by language and document kind) before any question is drafted. A document that has an official version in a second language stays in its group, and the pairing is recorded in the manifest: it is the source of the cross-lingual pairs.
- **D-21: Public-benchmark overlap.** A corpus document that is also a document of a public dev or test part is never assigned to TRAIN. The split step applies this from the public sets' identifier lists (plan 11-08) before the split is written.
- **D-22: Size stop.** If the measured corpus exceeds 20 M tokens the plan stops after the manifest and reports, instead of trimming silently. The research proposes the per-language targets; the three languages should be as balanced as the admitted sources allow, and the measured shares are recorded.
- **D-23: Brief 3 resources are candidates.** IFRS Taxonomy, ESEF and US-GAAP XBRL taxonomies, CAS and OIC terminology, IATE finance terms, ECB and Banca d'Italia glossaries; FinQA, TAT-QA, ConvFinQA, FinanceBench, FinEval, CFLUE, CFBenchmark, FinMTEB; voyage-finance-2, BGE-M3, Qwen3-Embedding, rerankers. None is used until its row is admitted.
- **D-24: Admission rule.** A resource is used only when (1) it comes from the body that maintains it or from its authors, (2) its licence or terms were read on that body's own page and the wording is saved with the date, and (3) the wording covers the intended use. Three uses are told apart and each needs cover: `eval`, `train` and `serve`. Unclear terms, or terms confirmed only through a secondary source, mean not used for that use, recorded with the reason.
- **D-25: One register, one egress register.** Every resource has one row (source page, licence wording, date read, language, size, access route, cost, admitted uses, hash of each file taken). Every vendor that would receive corpus or question text has one row with its retention terms read on the vendor's own page and a local alternative. A plan that uses a resource or sends text checks the row first.
- **D-26: Suitability of public sets.** A public set counts as suitable for retrieval question answering only when: its text is in one of the three languages; its terms allow evaluation use; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or tagging task. The rules are registered in `11-GATES.md` before any benchmark file is opened. A suitable set enters the public kind of the scorecard; an unsuitable one is auxiliary and decides nothing. Derived probes are labelled derived. Each used set is divided once into public-dev and public-test; nothing from a public-test part is used for training, selection, prompt writing or tuning.
- **D-30: First experiment in memory (plan 11-03).** Candidates: the reference `text-embedding-3-small`, `BAAI/bge-m3`, `Qwen/Qwen3-Embedding`, `voyage-finance-2`, the current general Voyage model, and each further multilingual or finance embedder the research verifies; a lexical leg and a rerank leg as in Legal's G1. Probes are built from TRAIN documents only and are read per language and per directed language pair (question in one language, passage in another: six pairs), from documents with official versions in two languages and from machine-drafted questions. No candidate is preferred for its name. A candidate that needs text sent to a vendor runs only on an admitted egress row.

Also binding here: **D-03** (no corpus, benchmark, dictionary or prompt text in git; this file holds licence phrases, names, counts and prices only).

### Claude's Discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

### Deferred Ideas (OUT OF SCOPE)

- The arms: table row serialisation and header repeat, calculation tool and check, quantity tokens (`RAG_LEXICAL_QUANTITY`), section rules for annual reports, the three-language terminology dictionary (translation pairs are stored by Phase 4.1.1 and never expand a query today; whether the dictionary can serve cross-lingual retrieval without a new capability is a research question), query and document translation, embedding and rerank on the site, fine-tuning, the finance system prompt with the "no investment advice" notice.
- The reviewer's real set, the finance scorecard, the owner's settings decision and go-live.
- A Docling sidecar host.
- `myrag-staging`.
</user_constraints>

<phase_requirements>
## Phase Requirements (this part)

| ID | Description (short) | What this file gives the planner |
|----|---------------------|----------------------------------|
| DOM-08 | Data-egress register | Draft rows for six vendors with the retention and training wording re-read today, what changed against Legal's record, and the local alternative |
| DOM-10 | Licence register | Draft rows: 9 terminology, 22 corpus, 16 benchmark and 15 model rows, each with primary page, wording, date, language, size, access route, cost and a verdict per use |
| DOM-11 | Resources as evaluated arms | Which candidates can enter an arm now, which are blocked and by what |
| DOM-12 | Three kinds of items | Suitability of each public set under D-26; a plain statement that no Italian finance retrieval benchmark was found |
| DOM-13 | Train split only, contamination | Split shipped by each public set, its overlap with an EDGAR corpus (D-21), and a contamination note |
</phase_requirements>

## Summary

The findings that change the plan:

1. **English is unblocked.** The SEC states that EDGAR filings are free to reuse, with a declared User-Agent and at most 10 requests per second. The Federal Reserve Board's site is in the public domain. Both are admitted for all three uses. The declared contact for the SEC User-Agent is an owner decision (D-18).
2. **Italian is unblocked for evaluation, with one loss.** The ESEF repository `filings.xbrl.org` (27,839 filings, Italy included) says its data may be used without restriction; it speaks as the repository, not for the issuers, so `train` and `serve` stay unclear. The ECB, ESMA and the EBA allow reuse with the source named. **Banca d'Italia does not:** its copyright page allows personal use only and forbids reproduction "on any public or private information system" without written authorisation. Its annual report (Italian and English) is therefore out until the owner has that authorisation in writing.
3. **Chinese is the short language and must be reported to the owner (D-17).** No route to Chinese annual reports is admitted today: HKEX forbids text and data mining and scraping in terms; the Shanghai exchange allows non-commercial browsing and download only; cninfo states a copyright line and a disclaimer and no reuse terms; the Shenzhen exchange's legal page could not be read. Admitted Chinese text is limited to the Ministry of Finance accounting department (footer: reprint with the source named) and, for evaluation only, the CSRC. The People's Bank of China grants reuse only to media and sites it has licensed.
4. **The IFRS Foundation's material is closed to this use.** Its taxonomy terms forbid Commercial Use (research databases and data services are named), forbid translation, and its taxonomy page says a licence is required for "feeding IFRS intellectual property into any AI system". Its education material may only be used to teach students at recognised institutions. The taxonomy has no Chinese and no Italian translation on the Foundation's site. OIC forbids any redistribution without express authorisation. EFRAG forbids copying without written permission.
5. **No admitted source gives a three-language equivalence dictionary.** IATE's download file (admitted by Legal today) covers Italian and English and has no Chinese. The US-GAAP taxonomy may be incorporated unchanged (English labels only). The ECB glossary is reusable (English). Nothing admitted supplies Chinese equivalents; the CAS taxonomy page was not found today. The Chinese side of a dictionary needs either the CAS taxonomy read on the ministry's page or a table written by the reviewer.
6. **Public benchmarks: three English sets are admitted and suitable; no Chinese set is both; no Italian set exists.** FinQA and ConvFinQA (MIT) and TAT-QA (CC BY 4.0) fit D-26. FinanceBench, FinDER, FinEval, CFLUE, CFBenchmark and FiQA-2018 are non-commercial; the three Chinese sets are also multiple-choice or classification. FinMTEB's code is Apache-2.0 but its component dataset cards state no licence. **No native Italian finance retrieval benchmark was found**; the only Italian finance queries in the MTEB task list are translations of English or French questions over page images.
7. **FinQA, ConvFinQA, DocFinQA, FinanceBench and FinDER are built on reports of United States listed companies**, identified by ticker and year. An EDGAR corpus will overlap them; D-21 applies and plan 11-08 needs their identifier lists before the split.
8. **`voyage-finance-2` states no language.** The vendor's model table says only "Optimized for finance retrieval and RAG", and its launch post evaluates on English sets, two of which are the public benchmarks above. It enters the in-memory comparison as any other candidate (D-30) and its public-set scores carry a contamination mark.
9. **Vendor terms are unchanged against Legal's egress register**, with two notes: OpenRouter's zero-retention page now carries a notice that it and the related terms are being updated, and the entry for the OpenAI embedding model in its zero-retention list could not be re-read.

**Primary recommendation:** plan the corpus as English from EDGAR and the Federal Reserve, Italian from ESEF filings and the EU bodies, Italian and English pairs from the ECB, ESMA and the EBA, and put three owner items in the first wave: the SEC contact, the written request to Banca d'Italia, and a decision on the Chinese annual-report route. Until that decision, Chinese rests on ministry and regulator text and is short.

## Licence register (draft)

All rows read on 2026-12-04. Cost is $0 unless a price is given.

### 1. Terminology and taxonomies

| id | Resource | Authority and primary page | Licence or terms wording (clause) | Languages | Size | Access route | eval | train | serve |
|---|---|---|---|---|---|---|---|---|---|
| T-01 | IFRS Accounting Taxonomy | IFRS Foundation. Taxonomy page `https://www.ifrs.org/issued-standards/ifrs-taxonomy/`; terms `https://www.ifrs.org/content/dam/ifrs/about-us/legal-and-governance/legal-docs/taxonomy/taxonomy-terms-and-conditions.pdf` (no date printed) | Clause 3: "You may not use the Materials or part of the Materials for Commercial Use." The list names "data services" and "research database". Clause 5(d) forbids to "translate into another language". [VERIFIED: the terms PDF]. Taxonomy page: "a licence is required for commercial use, including ... feeding IFRS intellectual property into any AI system." [VERIFIED: the taxonomy page] | English. Translations listed by the Foundation: Japanese, Korean, Spanish, Ukrainian. Chinese and Italian are not listed [VERIFIED: `https://www.ifrs.org/issued-standards/ifrs-taxonomy/ifrs-taxonomy-translations/`] | Not read | Download from the Foundation's site; a licence request goes to `licences@ifrs.org` | not admitted | not admitted | not admitted |
| T-02 | ESEF taxonomy 2025 | ESMA. `https://www.esma.europa.eu/issuer-disclosure/electronic-reporting`; legal notice `https://www.esma.europa.eu/legal-notice` | Page: "The package includes labels in all EU languages." It is an extension of the IFRS Accounting Taxonomy [VERIFIED: the electronic-reporting page]. Notice: "Where copyright vests in a third party, permission for reproduction must be obtained from this copyright holder." [VERIFIED: the legal notice] | All EU languages; Italian and English follow from that sentence but are not named one by one | One zip package, published 2026-04-21 | Anonymous download | unclear: the base labels are the IFRS Foundation's (T-01); ESMA's notice sends third-party material to its holder | unclear: same | unclear: same |
| T-03 | US GAAP Financial Reporting Taxonomy (with the SEC Reporting Taxonomy) | Financial Accounting Foundation. `https://xbrl.fasb.org/terms/TaxonomiesTermsConditions.html` | "may be used by the public, royalty-free, in reporting financial statements" and "may be incorporated without change, in whole or in part, in other works". Modification is forbidden except translation; the Authorized Uses notice must be on the first page [VERIFIED: the terms page] | English | Not read | Anonymous download | admitted (labels unchanged, notice kept) | admitted (same condition) | admitted (same condition) |
| T-04 | China Accounting Standards terminology and the CAS XBRL taxonomy | Ministry of Finance, accounting department. `https://kjs.mof.gov.cn/` | Footer: "中华人民共和国财政部 版权所有，如需转载，请注明来源" [VERIFIED: `https://kjs.mof.gov.cn/`]. The taxonomy's own page and files were not found from the department's front page today | Chinese; whether the taxonomy carries English labels is [NOT VERIFIED] | Not read | Public pages | unclear: the taxonomy page and the notice inside its files were not read | unclear: same | unclear: same |
| T-05 | OIC standards and terminology | Fondazione OIC. `https://www.fondazioneoic.eu/note-legali/` | "la diffusione, distribuzione o ripubblicazione in qualsiasi forma, anche parziale," ... "dovranno venire espressamente autorizzate dalla Fondazione OIC"; personal use is free [VERIFIED: the note legali page, read through the fetch tool, which returned the sentence in two parts; the plain client's connection was reset]. No glossary was found on the site | Italian | Not applicable | Public pages | not admitted | not admitted | not admitted |
| T-06 | Italian GAAP XBRL taxonomy (PCI 2018-11-04) | XBRL Italia. `https://it.xbrl.org/materiali/tassonomie/tassonomia-principi-contabili-italiani-2018/` | No licence wording on the page; footer only: "© 2001-2026 XBRL International Inc. All rights reserved." [VERIFIED: that page] | Label languages not stated on the page [NOT VERIFIED] | One zip | Anonymous download | unclear: no reuse wording on the primary page | unclear: same | unclear: same |
| T-07 | IATE download file | Translation Centre for the Bodies of the EU. `https://iate.europa.eu/download-iate`, `https://iate.europa.eu/legal-notice` | Legal's register, read today by plan 10-08: reproduce and distribute "for non-commercial and commercial purposes", derivative works, credit line "Download IATE, European Union, [year]"; restricted to the download file [VERIFIED: `eval/reports/phase-10-live/resources.md:22`]. Re-check today: the page gave an application shell to a plain client and no terms text to the fetch tool, so the wording was not re-read | EU languages, Italian and English included. No Chinese section is offered on the legal-notice page [VERIFIED: `https://iate.europa.eu/legal-notice`, language list only]. Whether the export can be filtered by finance domain is [NOT VERIFIED] | Known after the export | EU Login export (owner step) | admitted | admitted | admitted (fixed credit line) |
| T-08 | ECB glossary | European Central Bank. `https://www.ecb.europa.eu/services/glossary/html/index.en.html`; copyright `https://www.ecb.europa.eu/services/disclaimer/html/index.en.html` | "users of this website may make free use of the information obtained directly from it"; it "must appear accurately and the ECB must be cited as the source"; changes must be stated [VERIFIED: the copyright page] | English. A page exists at the Italian address; whether its entries are translated is [NOT VERIFIED] | Not counted | Public pages | admitted | admitted | admitted (ECB cited, changes stated) |
| T-09 | Banca d'Italia glossary | Banca d'Italia. `https://www.bancaditalia.it/footer/glossario/index.html`; copyright `https://www.bancaditalia.it/footer/copyright/index.html` | "per solo uso personale, con esclusione di ogni utilizzo per fini di lucro"; no reproduction "su qualunque sistema informativo pubblico o privato, senza preventiva autorizzazione scritta della Banca" [VERIFIED: the copyright page; the English version says the same] | Italian and English versions exist; the two lists do not start with the same entries, so they are not aligned lists [VERIFIED: both glossary pages] | Not counted | Public pages | not admitted | not admitted | not admitted |

**Which could feed a zh/it/en equivalence dictionary**

| Pair | Admitted source today | Gap |
|---|---|---|
| it and en | T-07 (IATE download file); T-08 gives English terms with definitions | T-07 needs the owner's EU Login export. If Legal's export (plan 10-09) was filtered to legal domains, a second export is needed |
| en only | T-03 (US-GAAP labels) | Gives the English side of filing vocabulary; no equivalents |
| zh and en | none | T-01 has no Chinese translation and is not admitted; T-04 was not read |
| zh and it | none | No official source found |

A route worth one check by plan 11-08: the EU regulation that sets the ESEF format is published in the Official Journal in every EU language and its annex lists the taxonomy elements with labels; EUR-Lex reuse is admitted by Legal (`eval/reports/phase-10-live/resources.md:17`). Whether that annex carries its own notice for the IFRS-derived labels is [NOT VERIFIED]: EUR-Lex answered HTTP 202 with an empty body today.

### 2. Corpus sources

| id | Source | Authority and primary page | Licence or terms wording | Languages | Size | Access route and rate | eval | train | serve |
|---|---|---|---|---|---|---|---|---|---|
| C-01 | SEC EDGAR filings (10-K; also 20-F of foreign issuers) | US Securities and Exchange Commission. `https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data`, `https://www.sec.gov/about/webmaster-frequently-asked-questions`, `https://www.sec.gov/about/privacy-information` | "All Government-created content on sec.gov and EDGAR public filing content are free to access and reuse." [VERIFIED: the webmaster FAQ]. "Information presented on sec.gov is considered public information and may be copied or further distributed" [VERIFIED: the privacy page, Website Dissemination] | English | Every filing since 1994/1995 | Anonymous HTTPS; JSON APIs on `data.sec.gov` without a key; nightly bulk ZIP. "Current max request rate: 10 requests/second." "Please declare your user agent in request headers", sample `Sample Company Name AdminContact@<sample company domain>.com`. "The SEC does not allow botnets or automated tools to crawl the site." [VERIFIED: the accessing-EDGAR page] | admitted | admitted | admitted (SEC cited as the source) |
| C-02 | ESEF annual financial reports (Italian and other EU issuers) | XBRL International, `https://filings.xbrl.org/docs/about` | "At present, there are no restrictions on the ways that the data can be used." "Filings are sourced from the relevant data collection authority." [VERIFIED: the about page, read through the fetch tool]. The page does not speak of the issuers' copyright | Language is a column of the index; Italy is one of 28 country codes | 27,839 filings in all [VERIFIED: `https://filings.xbrl.org/`] | JSON API `https://filings.xbrl.org/api/filings`; no rate stated; **HTTP 429 to the first plain request from this network today** | admitted | unclear: the statement is the repository's and says "at present"; the issuers' rights are not addressed | unclear: same; owner decision |
| C-03 | Consob site and publications | Consob. `https://www.consob.it/web/consob/note-legali` | "È consentita la consultazione, la stampa, il download e il riutilizzo dei contenuti per finalità di studio, ricerca, informazione e documentazione", with the source cited [VERIFIED: that page] | Italian; English versions of reports [NOT VERIFIED] | Not counted | Public pages | admitted | unclear: the listed purposes do not name model training | unclear: commercial use is not named; owner decision |
| C-04 | Italian storage mechanisms (1Info, eMarket Storage) | Computershare S.p.A. `https://www.1info.it/`; Teleborsa `https://www.emarketstorage.it/` | 1Info returned an application shell with a copyright line only; eMarket Storage answered HTTP 403 [VERIFIED: both addresses]. No terms were read | Italian, some English | Not read | Not read | unclear: primary page not read | unclear: primary page not read | unclear: primary page not read |
| C-05 | cninfo (巨潮资讯), Chinese annual reports | Shenzhen Securities Information Co. `http://www.cninfo.com.cn/new/index` | "深圳证券信息有限公司 版权所有" and a disclaimer on accuracy; no reuse terms on the page; the site sells a data API [VERIFIED: that page] | Chinese | Not read | Web pages; paid data service | unclear: no reuse wording on the primary page | unclear: same | unclear: same |
| C-06 | Shanghai Stock Exchange site | Shanghai Stock Exchange. `https://www.sse.com.cn/home/legal/` | "任何机构或者个人可基于非商业目的浏览、下载本网站的内容"; no use for sale without written permission, "通过硬拷贝或电子抓取系统获取" included [VERIFIED: that page] | Chinese | Not read | Web pages | unclear: evaluation for a commercial site is not clearly a non-commercial purpose | not admitted | not admitted |
| C-07 | Shenzhen Stock Exchange site | Shenzhen Stock Exchange. `https://www.szse.cn/` | Legal page not reached (connection reset, then HTTP 404 on the guessed address) | Chinese | Not read | Not read | unclear: primary page not read | unclear: primary page not read | unclear: primary page not read |
| C-08 | HKEX and HKEXnews (H-share reports in Chinese and English) | Hong Kong Exchanges and Clearing. `https://www.hkex.com.hk/Global/Exchange/Terms-of-Use?sc_lang=en`, clause 5 | "You are not permitted to conduct, facilitate, enable, authorise or permit any text or data mining or web scraping in relation to this Website" [VERIFIED: that page]. Storage is for "personal use" only. Whether the same terms govern `hkexnews.hk` is [NOT VERIFIED]; no terms link was found there | Chinese (traditional and simplified) and English | Not read | Web pages | not admitted | not admitted | not admitted |
| C-09 | ECB publications (Annual Report, supervisory annual report, bulletins) | European Central Bank. `https://www.ecb.europa.eu/services/disclaimer/html/index.en.html`; language policy `https://www.ecb.europa.eu/services/languagepolicy/html/index.en.html` | Free use with accuracy and the ECB cited (quote in T-08). Exception: documents "that bear the name of their authors, such as ECB Working Papers and ECB Occasional Papers" need written authorisation [VERIFIED: the copyright page]. "our monetary policy decisions, our annual report" are available in the other official EU languages [VERIFIED: the language policy page] | English; Italian for the annual report and key content | Not counted | Public pages | admitted (not working or occasional papers) | admitted (same exclusion) | admitted (ECB cited, changes stated) |
| C-10 | Banca d'Italia publications (Relazione annuale and its English version) | Banca d'Italia. `https://www.bancaditalia.it/footer/copyright/index.html` | As T-09: personal use only; no reproduction on any information system without written authorisation. Open data on `dati.gov.it` are CC BY 4.0, which covers statistics, not the reports [VERIFIED: the copyright page]. The notice printed inside a report PDF was not read | Italian and English [VERIFIED: `https://www.bancaditalia.it/pubblicazioni/relazione-annuale/index.html` and its English version] | One report a year | Public pages | not admitted | not admitted | not admitted |
| C-11 | People's Bank of China reports (annual report, monetary policy and financial stability reports) | People's Bank of China. `https://www.pbc.gov.cn/rmyh/109345/index.html` | "已经中国人民银行许可的媒体、网站，在下载使用时必须注明'稿件来源：中国人民银行网站'"; "本网内容以中文版为准，英文版仅供参考" [VERIFIED: that page] | Chinese and English; annual reports 2007 to 2025 listed in English [VERIFIED: `https://www.pbc.gov.cn/en/3688110/3688259/3689032/3709448/index.html`] | Not counted | Public pages | unclear: reuse is granted only to media and sites the Bank has licensed | unclear: same | unclear: same |
| C-12 | Federal Reserve Board publications | Board of Governors of the Federal Reserve System. `https://www.federalreserve.gov/disclaimer.htm` | "Unless otherwise indicated, information on Board's website is in the public domain and may be copied and distributed without permission." [VERIFIED: that page] | English | Not counted | Public pages | admitted | admitted | admitted (Board cited; third-party items excluded) |
| C-13 | BIS publications | Bank for International Settlements. `https://www.bis.org/terms_conditions.htm` | "Users may download, display, print out, photocopy or redistribute any BIS Material for non-commercial purposes." A limited extract is at most 400 words [VERIFIED: that page] | English | Not counted | Public pages | unclear: non-commercial only | not admitted | not admitted |
| C-14 | EBA publications and guidelines | European Banking Authority. `https://www.eba.europa.eu/legal-notice` | "Reproduction of all EBA material on this site is authorised, provided the source is acknowledged, save where otherwise stated." [VERIFIED: that page] | English; guidelines in the EU languages [NOT VERIFIED] | Not counted | Public pages | admitted | admitted | admitted (source acknowledged) |
| C-15 | ESMA publications and guidelines | ESMA. `https://www.esma.europa.eu/legal-notice` | "Reproduction of all information on this site (ESMA Library) is authorised except as otherwise stated, provided the source is acknowledged" [VERIFIED: that page]. Transformed material needs a disclaimer | English; guidelines in the EU languages [NOT VERIFIED] | Not counted | Public pages | admitted | admitted | admitted (source acknowledged; disclaimer on transformed text) |
| C-16 | IMF publications | International Monetary Fund. `https://www.imf.org/en/about/copyright-and-terms` | "The IMF prohibits bulk download of information by automated technology without explicit permission"; it "does not permit use of its Content or Sites for the training of large language models" [VERIFIED: that page, read through the fetch tool] | English, some Chinese | Not applicable | Not used | not admitted | not admitted | not admitted |
| C-17 | CSRC site (annual reports, rules, questions and answers) | China Securities Regulatory Commission. `https://www.csrc.gov.cn/csrc/c100227/c1362477/content.shtml` (dated 2008-11-28) | "本网站所有信息的版权属中国证监会所有。未经中国证监会许可，不得更改、销售或租赁本网站信息。" [VERIFIED: that page] | Chinese; an English site lists Annual Reports [VERIFIED: `https://www.csrc.gov.cn/csrc_en/c102063/common_list.shtml`] | Not counted | Public pages | admitted (text unchanged, not sold) | unclear: the wording does not speak of training | unclear: a paid site may count as selling; owner decision |
| C-18 | Ministry of Finance accounting department (standards, interpretations, policy explanations) | Ministry of Finance of the PRC. `https://kjs.mof.gov.cn/` | Footer as T-04: copyright of the Ministry, "如需转载，请注明来源" [VERIFIED: that page]. The front page lists standards, interpretation No. 20 and a "政策解读" section | Chinese | Not counted | Public pages; the address answered HTTP 502 once and 200 on the retry | admitted | unclear: reprint wording does not speak of training | admitted (source named) |
| C-19 | IFRS Foundation education material | IFRS Foundation. `https://www.ifrs.org/legal/education-material-licensing/`; website terms `https://www.ifrs.org/legal/terms-and-conditions/` (updated December 2025) | "These training materials may only be used to educate students at recognised institutions of higher learning" [VERIFIED: the education page]. Terms clause 5.3: "You are not permitted to 'scrape' or otherwise use any automated data collection, download, or indexing methods" [VERIFIED: the terms page] | English; translations of standards exist under licence | Not applicable | Not used | not admitted | not admitted | not admitted |
| C-20 | OIC standards and explanatory documents | Fondazione OIC. As T-05 | As T-05 | Italian | Not applicable | Not used | not admitted | not admitted | not admitted |
| C-21 | EFRAG documents | EFRAG. `https://www.efrag.org/en/disclaimer` | Any "copy, adaptation, change, translation, arrangement, public announcement, renting" is prohibited without EFRAG's prior written permission [VERIFIED: that page, read through the fetch tool] | English | Not applicable | Not used | not admitted | not admitted | not admitted |
| C-22 | EUR-Lex financial legislation (accounting, prospectus, banking and market acts) | Publications Office of the EU. Legal's row R-02 | Reuse of legal documents for commercial or non-commercial purposes; consolidated texts CC BY 4.0 [VERIFIED: `eval/reports/phase-10-live/resources.md:17`; not re-read today, EUR-Lex answered HTTP 202 with an empty body]. The notice carried by the acts that adopt IFRS standards is [NOT VERIFIED] | Italian and English (24 EU languages) | Per act | Anonymous Cellar routes (Legal) | admitted (not the acts that reproduce IFRS standards until their notice is read) | admitted (same exclusion) | admitted (same exclusion) |

**Who holds the copyright in an issuer's annual report.** The issuer does; publication through a regulator or a storage mechanism does not by itself grant reuse [NOT VERIFIED: general legal position, no page read]. The register therefore rests on what each collecting body states: the SEC says EDGAR filings are free to reuse (C-01); `filings.xbrl.org` says there are no restrictions at present (C-02); the Chinese and Hong Kong sites say the opposite or nothing (C-05 to C-08).

**Sources that publish the same document officially in two languages**

| Pair | Source | Row | Status |
|---|---|---|---|
| it and en | ECB Annual Report and the annual report on supervisory activities | C-09 | admitted |
| it and en | ESMA and EBA guidelines | C-14, C-15 | admitted; the Italian versions were not counted today |
| it and en | EU financial legislation | C-22 | admitted |
| it and en | Italian issuers that file an English version beside the Italian one | C-02 | eval only; how many issuers have both is counted from the index's language column by plan 11-02 |
| it and en | Banca d'Italia annual report | C-10 | blocked until written authorisation |
| zh and en | CSRC annual reports | C-17 | eval only; that the same years exist in both languages is [NOT VERIFIED] |
| zh and en | People's Bank of China reports | C-11 | unclear; the Bank states the English version is for reference only |
| zh and en | Issuers listed in Shanghai or Shenzhen and Hong Kong | C-05 to C-08 | blocked |
| zh and it | none found | | The two directed pairs zh and it can only come from machine-drafted questions (D-30) |

### 3. Public benchmarks

| id | Set | Authors and primary page | Licence wording | Language | Size and splits | Source documents | eval | train | serve |
|---|---|---|---|---|---|---|---|---|---|
| B-01 | FinQA | Chen and others. `https://github.com/czyssrs/FinQA` | "MIT License Copyright (c) 2021 Zhiyu Chen" [VERIFIED: `https://raw.githubusercontent.com/czyssrs/FinQA/main/LICENSE`]. An IBM copy on the Hub is tagged `cc-by-4.0` [VERIFIED: `https://huggingface.co/datasets/ibm-research/finqa`] | English | train, dev, a public test with references and a private test without [VERIFIED: the README]. Counts [NOT VERIFIED] | Report pages; the id is "composed by the original report name plus example index", for example `ETR/2016/page_23.pdf-2` [VERIFIED: the README] | admitted | not admitted (D-26, D-13: public sets are never trained on) | not applicable |
| B-02 | ConvFinQA | Chen and others. `https://github.com/czyssrs/ConvFinQA` | "MIT License Copyright (c) 2022 Zhiyu Chen" [VERIFIED: `https://raw.githubusercontent.com/czyssrs/ConvFinQA/main/LICENSE`] | English | Conversations: train 3,037, dev 421, test 434; test answers are not released [VERIFIED: the repository page] | The FinQA report pages | admitted | not admitted (as B-01) | not applicable |
| B-03 | TAT-QA | Zhu and others. `https://github.com/NExTplusplus/TAT-QA` | "The TAT-QA dataset is under the license of Creative Commons (CC BY) Attribution 4.0 International" [VERIFIED: the README]; code MIT | English | 16,552 questions over 2,757 hybrid contexts; train, dev, test; test answers released in January 2024 [VERIFIED: the README and `https://huggingface.co/datasets/next-tat/TAT-QA`] | "real-world financial reports"; the company behind each context is not stated on the page | admitted (attribution) | not admitted (as B-01) | not applicable |
| B-04 | FinanceBench (public sample) | Patronus AI. `https://huggingface.co/datasets/PatronusAI/financebench` | Card licence `cc-by-nc-4.0` [VERIFIED: the card] | English | 150 questions, one split named `train` | 10-K, 10-Q, 8-K and earnings documents; each row names `company` and `doc_name` | not admitted: non-commercial; use for a commercial site needs the authors' written permission (Legal's D-61 precedent) | not admitted | not applicable |
| B-05 | FinDER | Linq AI Research. `https://huggingface.co/datasets/Linq-AI-Research/FinDER` | Card licence `cc-by-nc-4.0` [VERIFIED: the card metadata] | English | One split | 10-K filings (the repository holds `10-k.zip`) | not admitted (as B-04) | not admitted | not applicable |
| B-06 | FinanceRAG (ICAIF-24) | Linq AI Research. `https://huggingface.co/datasets/Linq-AI-Research/FinanceRAG` | The card answered HTTP 401 today | English | Not read | Not read | unclear: primary page not read | unclear: primary page not read | not applicable |
| B-07 | FiQA-2018 (opinion question answering) | The challenge organisers. `https://sites.google.com/view/fiqa/home` | "The training data is available only for non-commercial use." The same for the test data [VERIFIED: that page]. The BEIR copy is tagged `cc-by-sa-4.0`, which is BEIR's tag, not the organisers' | English | 57,638 passages, 6,648 queries on the BEIR card | Forum and microblog posts, not reports | not admitted | not admitted | not applicable |
| B-08 | FinEval | SUFE AIFLM Lab. `https://huggingface.co/datasets/SUFE-AIFLM-Lab/FinEval` | Card licence `cc-by-nc-sa-4.0`; "Labels on the test split are not released." [VERIFIED: the card]. The code repository is Apache-2.0 | Chinese | 4,661 multiple-choice questions, 34 subjects; dev, val, test | Exam questions, no documents | not admitted | not admitted | not applicable |
| B-09 | CFLUE | Alibaba Cloud authors. `https://github.com/aliyun/cflue` | "The CFLUE dataset follows Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License." [VERIFIED: the README] | Chinese | Over 38,000 multiple-choice questions and over 16,000 task instances | Exam questions and task texts | not admitted | not admitted | not applicable |
| B-10 | CFBenchmark | Tongji FinLab. `https://github.com/TongjiFinLab/CFBenchmark` | "CFBenchmark is a research preview intended for non-commercial use only" [VERIFIED: the README] | Chinese | 3,917 texts, eight tasks | Recognition, classification and generation tasks | not admitted | not admitted | not applicable |
| B-11 | FinMTEB | Tang and Yang. `https://github.com/yixuantt/FinMTEB`; datasets under `https://huggingface.co/FinanceMTEB` | Code: Apache License 2.0 [VERIFIED: `https://raw.githubusercontent.com/yixuantt/FinMTEB/main/LICENSE`]. The component cards read (FinQA, TATQA, FinanceBench, FiQA, FinEvaRetrieval, DISCFinLLM-Retrieval, AlphaFin, FinTruthQA, TheGoldmanEncyclopedia-zh, Apple-10K-2022) state no licence [VERIFIED: the Hub metadata of each] | English and Chinese; no Italian [VERIFIED: the README: 64 datasets, 7 task types] | 64 datasets; each component ships one file set named `train` | Mixed; several are re-hosts of B-01, B-03, B-04, B-07 and B-08 | unclear: component cards state no licence; each upstream must be read (FinQA and TAT-QA parts fall under B-01 and B-03) | not admitted | not applicable |
| B-12 | T2Ranking (MTEB `T2Retrieval`) | Xie and others. `https://github.com/THUIR/T2Ranking` | "The dataset is licensed under the Apache License 2.0" [VERIFIED: `https://raw.githubusercontent.com/THUIR/T2Ranking/main/README.md`] | Chinese | One `dev` split on the MTEB copy | Web search passages across domains, finance among them [VERIFIED: `https://docs.mteb.org/overview/available_tasks/retrieval/`] | admitted | not admitted (as B-01) | not applicable |
| B-13 | DocFinQA | Kensho. `https://huggingface.co/datasets/kensho/DocFinQA` | Card licence `mit` [VERIFIED: the card metadata] | English | train, dev, test files | FinQA questions over full filings [NOT VERIFIED: the card text was not read] | admitted | not admitted (as B-01) | not applicable |
| B-14 | ViDoRe v3 Finance (English reports) | The ViDoRe authors. `https://huggingface.co/datasets/vidore/vidore_v3_finance_en` | Card licence `cc-by-4.0` [VERIFIED: the card metadata] | English page images; queries "created in english, then translated to french, german, italian, portuguese and spanish" [VERIFIED: the MTEB task list] | One `test` split | 2024 reports of four United States banks (file names in the repository) | admitted | not admitted | not applicable |
| B-15 | MultiFin | Jørgensen and others. Hub copy `https://huggingface.co/datasets/awinml/MultiFin` | The copy states no licence; the authors' repository could not be read (GitHub API closed to this session) | 15 languages, Italian included | train, validation, test | Article headlines with topic labels | unclear: primary page not read | unclear: primary page not read | not applicable |
| B-16 | MTEB re-hosts `FinQARetrieval`, `FinanceBenchRetrieval` | MTEB maintainers. `https://huggingface.co/datasets/mteb/FinQARetrieval`, `.../FinanceBenchRetrieval` | Both tagged `mit` [VERIFIED: the Hub metadata]. The second derives from B-04, whose authors' licence is non-commercial | English | One `test` split each, with qrels | As B-01 and B-04 | FinQARetrieval admitted; FinanceBenchRetrieval not admitted (upstream B-04) | not admitted | not applicable |

**Suitability under D-26** (to be registered in `11-GATES.md` before any benchmark file is opened)

Conditions: (1) text in zh, it or en; (2) terms on the primary page allow evaluation; (3) queries with relevance judgements, or questions with an answer key whose supporting text can be put in a searchable corpus; (4) not only classification or tagging.

| Set | (1) | (2) | (3) | (4) | Result | Own dev and test | EDGAR overlap (D-21) |
|---|---|---|---|---|---|---|---|
| FinQA (B-01) | met | met | met (gold supporting facts on a report page) | met | **suitable** | yes; use dev and the public test | yes: ids carry ticker and year |
| ConvFinQA (B-02) | met | met | met for first turns; later turns depend on the conversation | met | suitable for first turns; later turns auxiliary | dev only (test answers withheld) | yes: same pages as FinQA; a page in both sets goes to one side |
| TAT-QA (B-03) | met | met | met (hybrid context with an answer key) | met | **suitable** | yes | cannot be decided from the card; plan 11-08 checks whether the files name the reports |
| DocFinQA (B-13) | met | met | met | met | suitable; whole-filing variant of FinQA, so it is not a second independent set | yes | yes |
| FinanceBench (B-04), FinDER (B-05) | met | not met | met | met | not opened; document names kept as a never-TRAIN reserve, names only | no | yes |
| FiQA-2018 (B-07) | met | not met | met | met | not opened | yes | no |
| FinEval (B-08), CFLUE (B-09) | met | not met | not met (no documents) | met | not opened | n/a | no |
| CFBenchmark (B-10) | met | not met | not met | not met | not opened | n/a | no |
| FinMTEB Chinese retrieval parts (B-11) | met | not established | met | met | not opened until each upstream licence is read | no (single file set) | no |
| T2Ranking (B-12) | met | met | met | met | suitable by rule, but general web search, not finance documents: auxiliary reading for Chinese | dev only | no |
| ViDoRe v3 Finance (B-14) | met for the queries | met | met only if the page text is shipped beside the images [NOT VERIFIED] | met | candidate derived probe for Italian questions over English passages; translated queries, labelled as such | test only | yes: 2024 reports of four banks |
| MultiFin (B-15) | met | not established | not met | not met (topic classification) | not opened | n/a | no |

**Italian.** No native Italian finance retrieval or question-answering benchmark was found on the MTEB task list, in FinMTEB or on the Hub searches made today. The Italian part of the public kind of the scorecard is therefore empty, and DOM-12 records the reason; Italian rests on the golden set and the reviewer's set.

**Chinese.** No Chinese finance set is both admitted and suitable today. T2Ranking is admitted and has real relevance judgements, but it is general web search.

**Contamination (DOM-13).** FinQA, ConvFinQA, TAT-QA and FiQA are public since 2021 or earlier and are standard evaluation sets; any generation model and any embedding model may have seen them [NOT VERIFIED: no vendor states its training data]. Voyage's launch post for `voyage-finance-2` reports scores on FinanceBench, TAT-QA and an Apple 10-K set [VERIFIED: `https://blog.voyageai.com/2024/06/03/domain-specific-embeddings-finance-edition-voyage-finance-2/`]. Every public-set number in the scorecard carries this mark.

### 4. Models

| id | Model | Authority and primary page | Licence or terms | Languages stated | Size | Where it runs | Price per 1 M tokens | eval | train | serve |
|---|---|---|---|---|---|---|---|---|---|---|
| M-01 | `text-embedding-3-small` | OpenAI. `https://developers.openai.com/api/docs/models/text-embedding-3-small` | Proprietary API; Legal's row R-16 [VERIFIED: `eval/reports/phase-10-live/resources.md:31`] | Not stated on the page read | 1536 dimensions (Legal's row) | OpenAI; OpenRouter (providers OpenAI and Azure) | $0.02 [VERIFIED: the OpenAI page and `https://openrouter.ai/openai/text-embedding-3-small`] | admitted | n/a | admitted |
| M-02 | `BAAI/bge-m3` | BAAI. `https://huggingface.co/BAAI/bge-m3` | `mit` [VERIFIED: the card metadata] | Multilingual | 1024 dimensions, 8,192 tokens | Open weights; DeepInfra; OpenRouter; the project's sidecar image | $0.010 hosted [VERIFIED: `https://deepinfra.com/BAAI/bge-m3`, `https://openrouter.ai/baai/bge-m3`]; $0 local | admitted | admitted | admitted |
| M-03 | `Qwen/Qwen3-Embedding-0.6B` | Qwen team. `https://huggingface.co/Qwen/Qwen3-Embedding-0.6B` | `apache-2.0` [VERIFIED: the card metadata] | Over 100 languages (Legal's row R-21) | 1024 dimensions | Open weights; DeepInfra | $0.010 [VERIFIED: `https://deepinfra.com/Qwen/Qwen3-Embedding-0.6B`]. The OpenRouter page showed no price for it today | admitted | admitted | admitted |
| M-04 | `Qwen/Qwen3-Embedding-4B` | Qwen team. `https://huggingface.co/Qwen/Qwen3-Embedding-4B` | `apache-2.0` [VERIFIED: the card metadata] | As M-03 [NOT VERIFIED on this card] | Not read | Open weights; DeepInfra; OpenRouter | $0.020 [VERIFIED: `https://deepinfra.com/Qwen/Qwen3-Embedding-4B`, `https://openrouter.ai/qwen/qwen3-embedding-4b`] | admitted | admitted | admitted |
| M-05 | `Qwen/Qwen3-Embedding-8B` | Qwen team. `https://huggingface.co/Qwen/Qwen3-Embedding-8B` | `apache-2.0`, with a LICENSE file [VERIFIED: the card metadata] | Over 100 languages (Legal's row R-20) | 4096 dimensions, 32 K tokens | Open weights; DeepInfra; OpenRouter (DeepInfra, Nebius, Prime Intellect, SiliconFlow) | $0.010 [VERIFIED: `https://deepinfra.com/Qwen/Qwen3-Embedding-8B`]; $0.01 on OpenRouter, $0.04 through SiliconFlow | admitted | admitted | admitted |
| M-06 | `voyage-finance-2` | Voyage AI. `https://docs.voyageai.com/docs/embeddings`; terms `https://www.voyageai.com/tos` (last updated 29 October 2026) | Proprietary API under the Voyage terms (egress row E-04) | **None stated.** The table says "Optimized for finance retrieval and RAG." [VERIFIED: the embeddings page]. The launch post names no language and evaluates on English sets | 1024 dimensions, 32,000 tokens | Voyage API only | $0.12, 50 M tokens free [VERIFIED: `https://docs.voyageai.com/docs/pricing`] | admitted on row E-04 | n/a | admitted on row E-04 after the opt-out |
| M-07 | `voyage-4-large` (also `voyage-4`, `voyage-4-lite`) | Voyage AI. Same pages | As M-06 | "The best general-purpose and multilingual retrieval quality." [VERIFIED: the embeddings page] | 1024 default (256, 512, 2048), 32,000 tokens | Voyage API only | $0.12; `voyage-4` $0.06; `voyage-4-lite` $0.02; 200 M tokens free [VERIFIED: the pricing page] | admitted on row E-04 | n/a | admitted on row E-04 after the opt-out |
| M-08 | Voyage rerankers `rerank-3`, `rerank-3-lite` | Voyage AI. `https://docs.voyageai.com/docs/reranker` | As M-06 | None stated for the two current models; the older `rerank-2.5` rows mention multilingual support [VERIFIED: the reranker page] | 32,000 tokens | Voyage API only | $0.05 and $0.02; 200 M free; usage is "(the number of query tokens × the number of documents) + sum of the number of tokens in all documents" [VERIFIED: the pricing page] | admitted on row E-04 | n/a | admitted on row E-04 after the opt-out |
| M-09 | Cohere rerankers `rerank-v5.0-pro`, `rerank-v5.0-fast` | Cohere. `https://docs.cohere.com/docs/rerank-overview` | Proprietary API (Legal's row R-26) | "A single multilingual model"; "trained for performance across 100+ languages" [VERIFIED: the rerank overview] | 32 k context (Legal's row) | Cohere API | Not read: the pricing page shows no per-model price to a plain reader; billing is per search, "one query with up to 100 documents" [VERIFIED: `https://cohere.com/pricing`] | admitted on row E-05 | n/a | admitted on row E-05 |
| M-10 | `BAAI/bge-reranker-v2-m3` | BAAI. `https://huggingface.co/BAAI/bge-reranker-v2-m3` | `apache-2.0` [VERIFIED: the card metadata] | Tag `multilingual` | Not read | Open weights only: DeepInfra and OpenRouter answered HTTP 404 for it today | $0 local | admitted (in memory) | admitted | unclear: no existing reranker option serves it (PART B) |
| M-11 | `Qwen/Qwen3-Reranker-0.6B` and `-8B` | Qwen team. `https://huggingface.co/Qwen/Qwen3-Reranker-0.6B` | `apache-2.0` [VERIFIED: the card metadata of both] | Not read on the card | Not read | Open weights; DeepInfra | $0.010 and $0.050 [VERIFIED: `https://deepinfra.com/Qwen/Qwen3-Reranker-0.6B`, `.../Qwen3-Reranker-8B`] | admitted (in memory) | admitted | unclear: as M-10 |
| M-12 | `intfloat/multilingual-e5-large` | Microsoft authors. `https://huggingface.co/intfloat/multilingual-e5-large` | `mit` [VERIFIED: the card metadata] | `zh`, `it` and `en` are in the card's language list | 1024 dimensions, 512 tokens (medical research) | Open weights | $0 local | admitted | admitted | admitted |
| M-13 | `Alibaba-NLP/gte-multilingual-base` and `gte-multilingual-reranker-base` | Alibaba NLP. `https://huggingface.co/Alibaba-NLP/gte-multilingual-base` | `apache-2.0` [VERIFIED: the card metadata of both] | `zh`, `it`, `en` in the list | 768 dimensions (medical research) | Open weights | $0 local | admitted (in memory) | admitted | unclear: 768 dimensions do not match the 1024 slots |
| M-14 | Finance-specific embedders found | Their Hub cards | `FinLang/finance-embeddings-investopedia`: `cc-by-nc-4.0`, English. `valuesimplex-ai-lab/Fin-Retriever-base`: no licence, Chinese. `philschmid/bge-base-financial-matryoshka`: `apache-2.0`, English only. The Fin-E5 model of the FinMTEB authors answered HTTP 401 under both names tried [VERIFIED: the Hub metadata of each] | None is multilingual | n/a | Open weights | $0 | not admitted (non-commercial, no licence) or not a three-language candidate | not admitted | not admitted |
| M-15 | `jinaai/jina-embeddings-v3` | Jina AI. `https://huggingface.co/jinaai/jina-embeddings-v3` | `cc-by-nc-4.0` [VERIFIED: the card metadata] | Multilingual | n/a | Open weights, non-commercial | n/a | not admitted | not admitted | not admitted |

**No finance-specific multilingual embedder with a verifiable licence was found.** The candidates of D-30 that can run are M-01 to M-07 and M-12; the rerank leg has M-08, M-09 and, in memory, M-10 and M-11.

## Data-egress register (draft, DOM-08)

Wording re-read today on each vendor's own page and compared with Legal's record (`eval/reports/phase-10-live/egress.md:12-17`). In these waves the text sent is public filings and reports and drafted questions; no customer text.

| id | Vendor | What an arm would send | Retention and training wording today | Against Legal's row | Opt-out or zero-retention route | Local alternative |
|---|---|---|---|---|---|---|
| E-01 | OpenRouter | Chunk text and questions (embedding route); questions, chunks and answers (generation, drafting, judging) | "OpenRouter does not use your Inputs or Outputs for model training." "Some Model Providers may use your Inputs and Outputs for model training or improvement." Policy last updated December 2, 2026 [VERIFIED: `https://openrouter.ai/privacy`] | Same two sentences, same date. New on the zero-retention page: "We're updating this page and our related terms." The entry for the OpenAI embedding model in the zero-retention list could not be re-read (the list is not in the page text a plain client gets) | Account privacy settings; zero retention per account or request: "no routine storage of prompts or responses after processing" [VERIFIED: `https://openrouter.ai/docs/guides/features/zdr`] | `BAAI/bge-m3` on the sidecar or open weights in memory |
| E-02 | OpenAI (embeddings; vision for captions) | Chunk text, questions, page images if captioning runs | "data sent to the OpenAI API is not used to train or improve OpenAI models (unless you explicitly opt in to share data with us)"; abuse logs "retained for up to 30 days" [VERIFIED: `https://developers.openai.com/api/docs/guides/your-data`] | Same wording | Zero Data Retention "subject to prior approval by OpenAI" | As E-01; captions off |
| E-03 | DeepInfra | Chunk text and questions (`bge-m3`, Qwen3 embeddings, Qwen3 rerankers) | "we do not store the data you submit to our APIs on disk"; "We do not use data you submit to our APIs for training models, except when using Google or Anthropic models" [VERIFIED: `https://docs.deepinfra.com/account/data-privacy`] | Same wording, exception included | Default for the inference API; bulk calls may be kept "potentially on disk in encrypted form", so no bulk calls | Open weights in memory; `RAG_BGE_M3_SERVING=sidecar` |
| E-04 | Voyage AI | Chunk text and questions (`voyage-finance-2`, `voyage-4-large`); questions and candidates (rerank) | Unless the customer opts out, Voyage may use Customer Content "to train, improve, and otherwise further develop the Service"; after the opt-out content "will be immediately deleted by Voyage AI after it is processed for you" [VERIFIED: `https://www.voyageai.com/tos`, last updated October 29, 2026] | Same wording, same date | Dashboard opt-out: "you must have a payment method on file and be an organization Admin"; it cannot be reversed in the dashboard [VERIFIED: `https://docs.voyageai.com/docs/faq`] | `local_bm25` reranker; open-weight embedders |
| E-05 | Cohere | Questions and candidate chunk text (rerank) | "we automatically delete logged prompts and generations after 30 days"; "You can opt out from your prompts and generations being used to train Cohere models in your dashboard settings at any time." [VERIFIED: `https://cohere.com/enterprise-data-commitments`, last update December 5, 2025] | Same wording | Dashboard opt-out; zero retention only when "approved for zero data retention" | `local_bm25` reranker |
| E-06 | Anthropic | Drafted questions with their chunks (golden drafting, judging) | "we automatically delete inputs and outputs on our backend within 30 days of receipt or generation"; "By default, we will not use your inputs or outputs from our commercial products ... to train our models." [VERIFIED: `https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data`, `https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training`] | Same wording; flagged content "for up to 2 years" as before | Zero retention by agreement only | A drafting model through E-01 on a zero-retention route |
| E-07 | Hugging Face Hub | Nothing is uploaded; weights and benchmark identifier lists are downloaded | Not re-read today; Legal's row E-08 [VERIFIED: `eval/reports/phase-10-live/egress.md:19`] | Not re-checked | Never push a file to the Hub | n/a |

A finance difference from Legal: on the live site a customer question can name a company and a private financial position. That concerns the later live-use decision, not these waves.

## Closing

### (a) Admitted now, not admitted, owner must act

| Resource | Status today | Owner action that would change it |
|---|---|---|
| SEC EDGAR (C-01) | admitted, all uses | Decide the declared contact for the User-Agent header (D-18). No request is sent to `sec.gov` data paths before that |
| Federal Reserve Board (C-12) | admitted, all uses | none |
| ECB publications and glossary (C-09, T-08) | admitted, all uses (not working or occasional papers) | none |
| ESMA and EBA publications (C-14, C-15) | admitted, all uses | none |
| EUR-Lex financial legislation (C-22) | admitted through Legal's row | none; plan 11-08 re-reads the page and the notice on the acts that adopt IFRS |
| ESEF filings on `filings.xbrl.org` (C-02) | admitted for eval; train and serve unclear | Decide whether the repository's statement is enough for serving issuers' reports, or ask issuers. A session on a network the host does not rate-limit must make the requests |
| Ministry of Finance accounting department (C-18) | admitted for eval and serve; train unclear | none for these waves |
| CSRC (C-17) | admitted for eval; train and serve unclear | Decide before any serve use |
| Consob (C-03) | admitted for eval; train and serve unclear | Decide before any serve use |
| US-GAAP taxonomy (T-03) | admitted with its notice kept | none |
| IATE download file (T-07) | admitted (Legal) | EU Login export that includes the finance domains; check whether Legal's export already does |
| FinQA, ConvFinQA, TAT-QA, DocFinQA, T2Ranking, ViDoRe v3 Finance (B-01 to B-03, B-12 to B-14) | admitted for eval | none |
| `text-embedding-3-small`, `bge-m3`, Qwen3 embeddings, `multilingual-e5-large` (M-01 to M-05, M-12) | admitted | Evaluation-use answer per egress row, as Legal's decision 32 |
| Voyage models and rerankers (M-06 to M-08) | admitted on row E-04 | Opt out in the Voyage dashboard before any customer text; record the date |
| Banca d'Italia reports and glossary (C-10, T-09) | **not admitted** | Written authorisation from the Bank |
| Chinese annual reports: cninfo, SSE, SZSE (C-05 to C-07) | **unclear or not admitted** | Written permission or a data licence from Shenzhen Securities Information Co. or SSE Infonet, or a recorded decision to leave issuers' reports out of the Chinese part |
| HKEX (C-08) | **not admitted** | Written consent of HKEX |
| People's Bank of China (C-11) | **unclear** | The Bank's permission, or a recorded legal reading |
| IFRS Foundation taxonomy and education material (T-01, C-19) | **not admitted** | A licence from the Foundation (`licences@ifrs.org`); a fee may apply |
| ESEF taxonomy package (T-02) | **unclear** | Follows T-01, or the Official Journal route once its notice is read |
| CAS taxonomy (T-04), Italian GAAP taxonomy (T-06) | **unclear** | Read the taxonomy pages (plan 11-08); for T-06 a written question to XBRL Italia |
| OIC, EFRAG (T-05, C-20, C-21) | **not admitted** | Written authorisation from each |
| BIS, IMF (C-13, C-16) | **not admitted** for a commercial site | Written permission |
| 1Info, eMarket Storage (C-04) | **unclear: not read** | A browser session reads their terms |
| FinanceBench, FinDER, FiQA, FinEval, CFLUE, CFBenchmark (B-04, B-05, B-07 to B-10) | **not admitted** | The authors' written permission; only FinanceBench and FinDER would be worth asking for |
| FinMTEB components, FinanceRAG, MultiFin (B-06, B-11, B-15) | **unclear** | Plan 11-08 reads each upstream page |

### (b) Recommended corpus composition under the 20 M token stop

Every count and token figure in this table is a planning estimate [NOT VERIFIED]; plan 11-02 measures and records the shares (D-22). The target is about 16 M tokens, which leaves room for the measured figure to come out higher.

| Language | Source (row) | Document kind | Documents | Tokens (estimate) | Cross-lingual pairs it supplies |
|---|---|---|---|---|---|
| en | SEC EDGAR 10-K (C-01) | Annual reports, 20 issuers with 2 fiscal years each | 40 | 3.6 M | none by itself |
| en | Federal Reserve Board (C-12) | Monetary policy, financial stability and supervision reports | 12 | 0.7 M | none |
| en | ECB (C-09) | Annual Report and supervisory annual report, 4 years each | 8 | 1.0 M | en side of the it and en pairs |
| en | ESMA and EBA (C-14, C-15) | Guidelines and reports | 30 | 0.6 M | en side of the it and en pairs |
| it | ESEF filings (C-02) | Annual financial reports, 15 Italian issuers with 1 or 2 years | 25 | 3.7 M | it and en where the issuer filed both versions |
| it | ECB (C-09) | Italian versions of the same 8 reports | 8 | 1.0 M | it side |
| it | ESMA and EBA (C-14, C-15) | Italian versions of the same guidelines | 30 | 0.7 M | it side |
| it | EUR-Lex (C-22) | Financial acts, Italian and English | 20 | 0.6 M | both sides |
| zh | Ministry of Finance (C-18) | Standards, interpretations, policy explanations | 80 | 0.8 M | none |
| zh | CSRC (C-17) | Annual reports, rules, questions and answers (eval only) | 15 | 1.0 M | zh and en if the English annual reports match |
| zh | People's Bank of China (C-11) | Reports, only if the owner clears the row | 12 | 1.0 M | zh and en |
| zh | Chinese issuers (C-05 to C-08) | Annual reports, only with a permission | 20 | 4.0 M | zh and en for dual-listed issuers |

Without the two conditional rows the estimate is about 5.9 M English, 6.0 M Italian and **1.8 M Chinese** (13.7 M in all). Chinese is then under a seventh of the corpus and holds no company annual report. This is the D-17 report to the owner: either one of the Chinese routes of table (a) is opened, or the record states that the Chinese part is regulator and standard-setter text only and the Chinese numeric and table items of the golden set have little to stand on.

Pairs for the six directed language pairs: it and en come from official versions (ECB, ESMA, EBA, EUR-Lex, issuers with two versions). zh and en come from CSRC at most. zh and it have no official source; their probes are machine-drafted questions (D-30).

PDF-only sources (ECB reports, Chinese regulator reports) need the local Docling conversion of D-19; EDGAR and ESEF filings are HTML or inline XBRL. PART B decides.

Embedding cost at these sizes is small: 16 M tokens cost about $0.32 at $0.02 per 1 M tokens and about $1.92 at $0.12, before any free allowance. Rerank and drafting dominate the caps PART B proposes.

### (c) Open questions

1. **The Chinese annual-report route.** Which of: a licence from the Shenzhen or Shanghai information companies, written permission, or leaving issuers' reports out. Recommendation: put it to the owner in plan 11-01; plan the split so that a later Chinese addition is a new set of groups, not a re-split.
2. **Does the repository's statement on `filings.xbrl.org` cover serving?** It covers evaluation on its face. Recommendation: evaluation now; the serve decision goes to the owner with the configuration record, as Legal did for its share-alike source.
3. **Banca d'Italia.** Its annual report is the best Italian and English pair and it is closed. Recommendation: the owner sends the written request in the first wave; the split reserves the group.
4. **Rate limit on `filings.xbrl.org`.** HTTP 429 came on the first request from this network. Recommendation: plan 11-02 tries once from its own session at one request every few seconds and stops on 429; the fallback is the owner's network.
5. **Traditional or simplified Chinese.** Hong Kong sources are mostly traditional Chinese. The registry has one Chinese pack; whether it treats both scripts alike is PART B's check.
6. **IATE export scope.** Whether Legal's export contains the finance domains decides if the owner exports again.
7. **Pages not read today** that could add admitted sources, each needing a browser session: World Bank Open Knowledge Repository and OECD terms (both answered HTTP 403), the Shenzhen exchange's legal page, the Hong Kong Monetary Authority's copyright page (HTTP 404 on the address tried), the CAS taxonomy page, EUR-Lex.
8. **TAT-QA's source reports.** The card does not name the companies; D-21 needs to know whether its contexts can be matched to EDGAR filings.
9. **ViDoRe v3 Finance.** Whether the page text is shipped beside the images decides if it can be a derived Italian-to-English probe.

## Sources

### Primary pages read today

- IFRS Foundation: `https://www.ifrs.org/issued-standards/ifrs-taxonomy/`, the taxonomy terms PDF, `.../ifrs-taxonomy-translations/`, `https://www.ifrs.org/legal/terms-and-conditions/`, `.../legal/education-material-licensing/`, `.../legal/intellectual-property/`
- ESMA: `https://www.esma.europa.eu/issuer-disclosure/electronic-reporting`, `https://www.esma.europa.eu/legal-notice`
- FASB: `https://xbrl.fasb.org/terms/TaxonomiesTermsConditions.html`
- SEC: the accessing-EDGAR page, the webmaster FAQ, the privacy page, `https://www.sec.gov/search-filings/edgar-application-programming-interfaces`
- XBRL International: `https://filings.xbrl.org/`, `https://filings.xbrl.org/docs/about`; XBRL Italia: `https://it.xbrl.org/`, its taxonomy pages
- ECB: disclaimer and copyright, language policy, glossary; Banca d'Italia: copyright (it, en), glossary (it, en), annual report (it, en)
- Federal Reserve Board disclaimer; BIS terms; EBA legal notice; IMF terms; EFRAG disclaimer; Consob legal information; Fondazione OIC legal notes
- China: `https://kjs.mof.gov.cn/`, PBoC legal statement and English annual-report list, CSRC legal statement and English annual-report list, SSE legal statement, cninfo front page; HKEX terms of use
- Benchmarks: the repositories and cards named in section 3; `https://docs.mteb.org/overview/available_tasks/retrieval/`
- Models and vendors: the cards and pages named in section 4 and in the egress register

### Reused from Legal's executed registers (read in this repository today)

- `eval/reports/phase-10-live/resources.md` rows R-02, R-07, R-08, R-16 to R-21, R-25, R-26
- `eval/reports/phase-10-live/egress.md` rows E-01 to E-06, E-08

### Tried and failed

| Page | Result |
|---|---|
| `https://filings.xbrl.org/` (plain client) | HTTP 429 on the first request; not retried with that client |
| `https://iate.europa.eu/legal-notice`, `/download-iate` | Application shell only; wording not re-read |
| `https://www.fondazioneoic.eu/` (plain client) | Connection reset; read through the fetch tool |
| `https://www.emarketstorage.it/` | HTTP 403 |
| `https://www.1info.it/` | Application shell; the guessed disclaimer address HTTP 404 |
| `https://www.szse.cn/` legal page | Connection reset; guessed address HTTP 404 |
| `https://www.hkexnews.hk/` | No terms link in the page text |
| `http://www.mof.gov.cn/` | Empty page; the accounting department's own address worked on a retry |
| EUR-Lex act page | HTTP 202, empty body |
| `https://www.oecd.org/en/about/terms-conditions.html`, World Bank Open Knowledge Repository terms | HTTP 403 |
| `https://www.hkma.gov.hk/eng/other-information/copyright/` | HTTP 404 |
| `https://huggingface.co/datasets/Linq-AI-Research/FinanceRAG`, the Fin-E5 model cards | HTTP 401 |
| GitHub API (licence metadata) | Closed to this session; LICENSE and README files were read as raw files instead |

## Metadata

**Confidence breakdown**
- Licence wording: HIGH where tagged verified; four rows rest on Legal's reading of the same day (T-07, C-22, M-01, E-07).
- Verdicts: MEDIUM. `serve` verdicts for issuers' reports and for the Chinese regulators are readings of short notices and are put to the owner.
- Sizes, counts and token estimates: LOW; plan 11-02 measures.
- Benchmarks: HIGH for licences; MEDIUM for suitability (no benchmark file was opened, by rule).

**Research date:** 2026-12-04
**Valid until:** 2026-12-18 for vendor prices and terms (OpenRouter states its terms are being updated); 2027-01-03 for the licence pages of public bodies.
