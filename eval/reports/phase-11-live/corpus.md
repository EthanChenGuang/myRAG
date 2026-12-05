# Phase 11 (Finance domain site): corpus record (plan 11-02)

Live record of plan 11-02, executed on branch `exec/11-02` (plan head 2fcbc29e, merged with `exec/11-01` 655370af and `exec/11-08` c24517df). It holds counts, hashes, licence names, attribution lines and public identifiers of sources and filings. It holds no corpus text and no contact detail. The corpus, side files, manifest and work files are under `eval/golden/private/finance/corpus/` (git-ignored).

## Decisions (copies; the README of plan 11-01 is the binding record)

- decision 5: (a) [owner 2026-12-04, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
- decision 9: (c) [same words and provenance]
- decision 10: (a) [same words and provenance]
- decision 15: (a) [same words and provenance]

Read by value with `phase11_checks.py decisions 5=a '10=a|b|c' '15=a|b'` and `decisions 9=c 10=a 15=a` on 2026-12-04: ok.

sec contact: supplied

## Task 1: licences and access (2026-12-04)

`pushed`: ok on `exec/11-02`. Register lines `registers recorded` and `public identifier lists recorded` present. `public-ids.json` taken from `ops/orchestrator-briefs` with `git show`: `sha` equal to the register line, `public-ids` ok.

Chinese issuer pages (decision 9 (c), rule G5-8): short list of 12 issuers committed in `resources.md` (commit f3f6dce8) before any issuer page was opened; pages read and rows C-23 to C-34 appended (commit e68da832); none reads `admitted` for `eval`. The Shenzhen exchange's page reads as row C-07.

sources used: C-01, C-02, C-09, C-12, C-14, C-15, C-17, C-18, C-22
source C-01: used (declared contact in the User-Agent, owner decision 5 (a))
source C-02: used (eval only, owner decision 10 (a))
resource C-11: not used (verdict not admitted)
resource C-23: not used (verdict not admitted)
resource C-24: not used (verdict not admitted)
resource C-25: not used (verdict not admitted)
resource C-26: not used (verdict not admitted)
resource C-27: not used (verdict not admitted)
resource C-28: not used (verdict not admitted)
resource C-29: not used (verdict not admitted)
resource C-30: not used (verdict not admitted)
resource C-31: not used (verdict not admitted)
resource C-32: not used (verdict not admitted)
resource C-33: not used (verdict not admitted)
resource C-34: not used (verdict not admitted)

Every other corpus row of the register (C-03 to C-08, C-10, C-13, C-16, C-19 to C-21) is not a corpus row of this plan and was not opened.

### Licence table

Wording read again today on each source's own page and saved privately with address and date (`licences.md`).

| source | register row | licence (short name) | attribution line | automated access allowed | route and format found | evidence address | date |
|---|---|---|---|---|---|---|---|
| SEC EDGAR | C-01 | public filing content, free to access and reuse | Source: U.S. Securities and Exchange Commission, EDGAR | yes (at most 10 requests/s, declared User-Agent) | data.sec.gov submissions JSON, Archives HTML (10-K with inline XBRL) | https://www.sec.gov/about/webmaster-frequently-asked-questions | 2026-12-04 |
| ESEF repository | C-02 | no restrictions at present (repository statement); eval only | Source: filings.xbrl.org (XBRL International), data from the officially appointed mechanisms | yes (JSON API; 5.0 s spacing kept) | JSON API, report packages (XHTML with inline XBRL) | https://filings.xbrl.org/docs/about | 2026-12-04 |
| ECB | C-09 | free use, accurate, ECB cited; authored papers excluded | Source: European Central Bank | yes | HTML publication pages, PDF | https://www.ecb.europa.eu/services/disclaimer/html/index.en.html | 2026-12-04 |
| Federal Reserve Board | C-12 | public domain unless otherwise indicated; cite the Board | Source: Board of Governors of the Federal Reserve System | yes | HTML report pages, PDF | https://www.federalreserve.gov/disclaimer.htm | 2026-12-04 |
| EBA | C-14 | reproduction authorised, source acknowledged | Source: European Banking Authority | yes | HTML pages, PDF guidelines per language | https://www.eba.europa.eu/legal-notice | 2026-12-04 |
| ESMA | C-15 | reproduction authorised except as otherwise stated, source acknowledged | Source: European Securities and Markets Authority | yes | HTML library pages, PDF guidelines per language | https://www.esma.europa.eu/legal-notice | 2026-12-04 |
| CSRC | C-17 | CSRC copyright; no change, sale or rental without permission | 来源：中国证券监督管理委员会 | yes (no rule against it on the page) | HTML pages | https://www.csrc.gov.cn/csrc/c100227/c1362477/content.shtml | 2026-12-04 |
| Ministry of Finance, accounting department | C-18 | copyright of the Ministry, reprint with the source named | 来源：中华人民共和国财政部会计司 | yes (no rule against it on the page) | HTML pages, attachments | https://kjs.mof.gov.cn/ | 2026-12-04 |
| EUR-Lex | C-22 | reuse for commercial or non-commercial purposes (Decision 2011/833/EU); IFRS-adopting acts excluded | Source: EUR-Lex, © European Union | yes through Cellar (publications.europa.eu); the eur-lex.europa.eu HTML route answered 202 with an empty body (a browser challenge) and is not used | Cellar XHTML per language | https://eur-lex.europa.eu/content/legal-notice/legal-notice.html | 2026-12-04 |

### Access and format probes

One request per source and five more at its spacing (1.0 s; 5.0 s for `filings.xbrl.org`); `sec.gov` hosts with the declared contact as User-Agent, every other host with a generic one. No key, token, login or registration applies to any used source. No HTTP 429 and no firewall refusal. Logged in `work/requests.jsonl` (no User-Agent in any line): 56 requests, 54 HTTP 200, one connection error on `filings.xbrl.org` (retried, then 200), one HTTP 202 with an empty body on `eur-lex.europa.eu` (route dropped for Cellar).

licences confirmed

## Task 2: selection and download (2026-12-04)

`eval-finance/sources.json` (sha256 711013117dacf7c011721596fd7d6c7f02b2f36a8eaf3e00e77ee16f2878b0dc) pushed to `ops/orchestrator-briefs` (commit f6d4abbd) before the first request of kind `list` or `fetch`; not edited afterwards. Selection seed 20261204 (no seeded choice was needed: every list is ordered by the source).

### Selection rule per source

- C-01: 3 public-list issuers with the listed year and the year after (AAL 2015-2016, public-test; AAP 2011-2012 and AAPL 2014-2015, public-dev), 17 issuers at most two per sector with their two most recent 10-K filings; main 10-K document only.
- C-12: the four most recent HTML issues of the Monetary Policy Report, the Financial Stability Report and the Supervision and Regulation Report; each issue is its landing page with the section pages it links, in link order.
- C-09: ECB Annual Report and ECB Annual Report on supervisory activities, 2022 to 2025, English and Italian HTML editions.
- C-22: 20 acts by CELEX, the latest consolidated version through Cellar (SPARQL on the consolidations of each act), Italian and English.
- C-02: 15 Italian issuers from the ESEF repository (country IT), those with an English filing first; the first ten with two fiscal years, the next five with one (25 Italian reports), the English filing of the same year as the pair.
- C-18: the 80 most recent items of the accounting department's 政策发布 and 政策解读 listings whose title names a standard, an interpretation, an application guide, implementation questions and answers or a policy explanation.
- C-17: the eight most recent departmental rules (规章) on the CSRC's own listing.
- C-14, C-15: guidelines with an English and an Italian version, most recent first (EBA listing of document type Guidelines, then each guideline page; ESMA Library filtered to Guidelines and Recommendations); PDF only, listed and not fetched in this task (rule G5-13).

### Replaced or missing list entries

- C-01 XOM: the ticker now names a new holding company (CIK 2115436) with no 10-K; no reserve entry (UNH, WMT, ORCL, UPS, SO) fits the two-per-sector cap, so XOM is not replaced: 19 issuers, 38 filings.
- C-02 A2A: the repository holds no filing under A2A S.p.A. (only a subsidiary, not taken); the 15th issuer is the first reserve entry, Telecom Italia. One issuer's two reports (Italian and English, fiscal 2024) exceed the 200 MB per-file cap: not fetched (too-large).
- C-22 32014L0057 and 32019L2034 have no consolidated version in Cellar: the base act is fetched.
- C-17: the CSRC annual reports and question-and-answer documents of `sources.json` were not resolved by `select.py` (no listing of them found on the rules route); the corpus holds the eight rules only.
- C-14: 7 of the 15 EBA guidelines were found with an Italian version on the first 40 guideline pages.

### Documents per source

| source | fetched | skipped, by reason |
|---|---|---|
| C-01 | 38 | none |
| C-02 | 39 | not fetched (too-large): 2 |
| C-09 | 16 | reserve not needed: 4 |
| C-12 | 12 | reserve not needed: 3 |
| C-14 | 0 | pdf-only (rule G5-13): 14 |
| C-15 | 0 | pdf-only (rule G5-13): 30; reserve not needed: 10 |
| C-17 | 8 | reserve not needed: 5 |
| C-18 | 80 | reserve not needed: 10 |
| C-22 | 40 | reserve not needed: 10 |

### Requests by host and status

| host | 200 | other |
|---|---|---|
| www.sec.gov | 44 | |
| data.sec.gov | 155 | |
| filings.xbrl.org | 53 | 31 connection errors (retried) |
| www.federalreserve.gov | 87 | |
| www.ecb.europa.eu | 16 | |
| www.bankingsupervision.europa.eu | 11 | 3 HTTP 404 (listing addresses tried) |
| publications.europa.eu | 72 | 2 HTTP 404 (consolidated versions, base act used) |
| eur-lex.europa.eu | | 1 HTTP 202 (probe, route not used) |
| www.eba.europa.eu | 52 | 5 HTTP 400 (filter address tried) |
| www.esma.europa.eu | 10 | |
| kjs.mof.gov.cn | 137 | 3 HTTP 502 (retried) |
| www.csrc.gov.cn | 16 | 4 connection errors (retried) |

No HTTP 429, no firewall refusal. The four Financial Stability Report issues were fetched a second time after a fix of the section-page prefix (the first fetch had stored the landing page only); both fetches are in the log.

earlier attempt (2026-12-04T19:10): requests logged: 724 [702 at the end of task 2; 22 Italian PDF requests of task 3 added]
earlier attempt (2026-12-04T19:10): download complete

## Task 3: conversion, screen, groups and split (2026-12-04)

### Conversion

HTML, XHTML and inline XBRL read with the standard-library HTML parser (no DTD, no external entity or reference loaded); scripts, styles, images, navigation, the inline-XBRL header and elements styled `display:none` dropped; headings from the source's h1 to h6; tables as pipe tables with one header row and one separator row (leading header rows flattened, spanned labels repeated in header rows only, lone currency signs, ')' and '%' joined to their number, empty columns dropped, a unit line written as text above its table; one-column and one-row tables as paragraphs). ESEF reports were read from the repository's XHTML report file (no report package was opened). Counted per file with a scratch copy of the two patterns of `markdown-tables.ts`.

Converted: 229 HTML and XHTML documents; 4 Ministry of Finance pages hold their text only in attachments and gave no text (not in the manifest).

PDF-only documents (rule G5-13): after the HTML and XHTML conversion Italian had 7 groups in DEV (under 8), so its PDF-only candidates were fetched (22 Italian guideline PDFs, 7 EBA and 15 ESMA; 22 more requests) and converted locally with pdfplumber 0.11.4 in the scratch environment; English and Chinese were not short by groups. Chinese holds 359,152 tokens, under the 1.8 M of the composition, but it has no PDF-only candidate in `work/candidates.json` (the CSRC annual reports were not resolved and the Ministry's attachments were not listed), so no Chinese PDF was fetched.

earlier attempt (2026-12-04T19:10): pdf-local documents it: 22
earlier attempt (2026-12-04T19:10): pdf-local documents en: 0
earlier attempt (2026-12-04T19:10): pdf-local documents zh: 0

### Personal-data screen

earlier attempt (2026-12-04T19:10): personal-data documents screened: 251
earlier attempt (2026-12-04T19:10): personal-data documents dropped: 0
- national identification number (it, us, zh): 0
- health or criminal-record term next to a person: 0
- private contact next to a person: 0
- documents with officer data published by law (names, roles, pay; kept, open owner item): en 46, zh 9, it 4

### Groups, marks and split

earlier attempt (2026-12-04T19:10): group rule: (a) per report series or document family (owner decision 15)

Identical versions dropped: 0. Lineages with more than one version: 1 (an ESEF filing filed twice).

earlier attempt (2026-12-04T19:10): never-TRAIN groups: 5
- finqa: 3 groups (AAL test; AAP, AAPL dev)
- docfinqa: 3 groups (AAL test; AAP, AAPL dev)
- convfinqa: 2 groups (AAL test; AAP dev)
- vidore-fin: 2 groups (BAC, JPM test, by name for fiscal 2024)

earlier attempt (2026-12-04T19:10): G5-10: PASS

earlier attempt (2026-12-04T19:10): groups train: 91
earlier attempt (2026-12-04T19:10): groups dev: 32
earlier attempt (2026-12-04T19:10): groups test: 33
earlier attempt (2026-12-04T19:10): G5-11: PASS

Shares by groups: train 58.3%, dev 20.5%, test 21.2%. Shares by tokens: train 51.1%, dev 21.9%, test 27.0%. Seed 42, strata by the languages of the group and its most frequent document kind; strata under five groups pooled.

earlier attempt (2026-12-04T19:10): paired documents: 42
earlier attempt (2026-12-04T19:10): pairs en-it: 42
earlier attempt (2026-12-04T19:10): pairs en-zh: 0
earlier attempt (2026-12-04T19:10): pairs it-zh: 0

earlier attempt (2026-12-04T19:10): tables kept: 10070
earlier attempt (2026-12-04T19:10): tables without a header row: 0

Groups per language in DEV and TEST: zh 15 and 15, en 12 and 13, it 11 and 12; no language is under the group floor, so no thin line stands.

earlier attempt (2026-12-04T19:10): manifest rows: 251
earlier attempt (2026-12-04T19:10): manifest sha256 (before the size stop): 42c2dfaeb8ffa19474ea31f87da79afdb591f140c59abd4584fb53096120c356

### Size (D-22)

earlier attempt (2026-12-04T19:10): corpus tokens: 29487764

Per language: en 13,362,912 (research estimate 5.9 M), it 15,765,700 (6.0 M), zh 359,152 (1.8 M). The Italian and English ESEF annual reports (C-02) hold 18.6 M tokens, against 3.7 M in the research's estimate; the SEC 10-K filings 5.5 M against 3.6 M. Nothing was trimmed.

Contact search run early (2026-12-04, `env-present SEC_EDGAR_USER_AGENT --absent-from` over the private corpus directory, the scratch directory, the record directory and the ops-branch files): the full contact line stands in no file; the address part of it stands in two files that plan 11-01 wrote and pushed, `README.md` (line 14) and `operations.md` (line 15), inside the name of the Supabase organisation the connector showed. No file this plan wrote holds it. Task 4's search will name the same two files.

earlier attempt (2026-12-04T19:10): waiting for the owner: corpus above 20 M tokens (D-22)

## Continuation after the D-22 answer

owner answer (corpus above 20 M tokens, D-22): (a) reduced source list and refetch [owner 2026-12-04T23:08, typed in session session_01Jf64a4s7qpSGkNLtr2JaPK, words "D-22 选 (a)：用缩减后的来源列表重新抓取，继续任务 4"]

The wait line of the earlier attempt is answered. Nothing was trimmed from the earlier manifest: a new source list replaces the first one, and the selection, download, conversion and split are run again from it.

### Task 2 again: selection and download from the v2 list (2026-12-04T23:08 to 23:10)

`eval-finance/sources.json` v2 (sha256 bb019e1726815773fd535aaf8b7beaf2c4d8d6d25963b32cd13bb7ff13777785, commit 7cd2bd95 on `ops/orchestrator-briefs`) was pushed before the selection was run again; it supersedes v1 (711013117d…) and differs from it in two rows only:
- C-01: the 17 issuers take their most recent 10-K only (one fiscal year each); the three public-list issuers keep their two listed years (AAL 2015-2016, AAP 2011-2012, AAPL 2014-2015): 22 filings.
- C-02: the first ten issuers taken take their most recent fiscal year with an Italian filing, with the English filing of that year as the pair: 10 Italian issuers.

Every other row is unchanged. The selection ran on the saved listings (0 new requests). Every document the v2 list selects had been downloaded under v1 and was kept through the resumable state (0 new requests); the 39 documents only v1 selected were removed from the private corpus (originals, Markdown and side files).

Replaced or missing entries under v2: C-01 XOM as before (19 issuers, 22 filings); C-02: Snam's fiscal-2024 Italian and English reports exceed the 200 MB per-file cap (not fetched), so 9 issuers hold documents (10 Italian reports, one of them Leonardo's second filing of the same year, and 6 English pairs).

| source | fetched | skipped, by reason |
|---|---|---|
| C-01 | 22 | none |
| C-02 | 16 | not fetched (too-large): 2 |
| C-09 | 16 | reserve not needed: 4 |
| C-12 | 12 | reserve not needed: 3 |
| C-14 | 7 (Italian PDFs of task 3) | pdf-only (rule G5-13): 7 (English) |
| C-15 | 15 (Italian PDFs of task 3) | pdf-only (rule G5-13): 15 (English); reserve not needed: 10 |
| C-17 | 8 | reserve not needed: 5 |
| C-18 | 80 | reserve not needed: 10 |
| C-22 | 40 | reserve not needed: 10 |

requests logged: 724
download complete

### Task 3 again: conversion, screen, groups and split

All 212 kept documents were converted again from their originals with the same scripts (4 Ministry pages again gave no text). Italian is short without its PDF-only guidelines (a dry split without them gives Italian 7 groups in DEV and 6 in TEST), so the 22 Italian guideline PDFs stay in, converted locally with pdfplumber 0.11.4; English and Chinese are not short by groups, and Chinese has no PDF-only candidate.

pdf-local documents it: 22
pdf-local documents en: 0
pdf-local documents zh: 0

personal-data documents screened: 212
personal-data documents dropped: 0
- national identification number (it, us, zh): 0
- health or criminal-record term next to a person: 0
- private contact next to a person: 0
- documents with officer data published by law (names, roles, pay; kept, open owner item): en 26, zh 9, it 0

group rule: (a) per report series or document family (owner decision 15)

Identical versions dropped: 0. Lineages with more than one version: 1 (Leonardo, fiscal 2024, Italian, filed twice).

never-TRAIN groups: 3
- finqa: 3 groups (AAL test; AAP, AAPL dev)
- docfinqa: 3 groups (AAL test; AAP, AAPL dev)
- convfinqa: 2 groups (AAL test; AAP dev)
- vidore-fin: 0 groups (the BAC and JPM fiscal-2024 filings of v1 are no longer selected)

G5-10: PASS

groups train: 89
groups dev: 31
groups test: 30
G5-11: PASS

Shares by groups: train 59.3%, dev 20.7%, test 20.0%. Shares by tokens: train 63.0%, dev 15.6%, test 21.4%. Seed 42, strata by the languages of the group and its most frequent document kind; strata under five groups pooled.

paired documents: 34
pairs en-it: 34
pairs en-zh: 0
pairs it-zh: 0

tables kept: 5976
tables without a header row: 0

Groups per language in DEV and TEST: zh 15 and 15, en 12 and 9, it 10 and 11; no language is under the group floor of 8, so no thin line stands.

split written

## Task 4: measured corpus, publication and carry (2026-12-04)

### Measured corpus

documents zh: 84
tokens zh: 359152
groups zh train: 45
groups zh dev: 15
groups zh test: 15
documents en: 68
tokens en: 7918249
groups en train: 29
groups en dev: 12
groups en test: 9
documents it: 60
tokens it: 7946100
groups it train: 32
groups it dev: 10
groups it test: 11
corpus tokens: 16223501
languages at or below 20% of documents: none
chinese script hans: 84
chinese script hant: 0
chinese script ambiguous: 0


| language | documents | share of documents | tokens | share of tokens | research estimate (tokens, without conditional rows) |
|---|---|---|---|---|---|
| zh | 84 | 39.6% | 359,152 | 2.2% | 1.8 M |
| en | 68 | 32.1% | 7,918,249 | 48.8% | 5.9 M |
| it | 60 | 28.3% | 7,946,100 | 49.0% | 6.0 M |

Per source row, document kind, language and route (tables kept and without a header row):

| source row | document kind | language | documents | tokens | tables kept | tables without a header row | route |
|---|---|---|---|---|---|---|---|
| C-01 | annual_report | en | 22 | 3,097,903 | 2913 | 0 | html |
| C-02 | annual_report | en | 6 | 2,338,917 | 767 | 0 | xhtml |
| C-02 | annual_report | it | 10 | 5,387,346 | 1734 | 0 | xhtml |
| C-09 | authority_report | en | 8 | 397,108 | 69 | 0 | html |
| C-09 | authority_report | it | 8 | 689,048 | 69 | 0 | html |
| C-12 | authority_report | en | 12 | 1,147,717 | 248 | 0 | html |
| C-14 | guideline | it | 7 | 213,052 | 14 | 0 | pdf-local |
| C-15 | guideline | it | 15 | 209,596 | 77 | 0 | pdf-local |
| C-17 | legislation | zh | 8 | 83,148 | 0 | 0 | html |
| C-18 | standard_material | zh | 76 | 276,004 | 1 | 0 | html |
| C-22 | legislation | en | 20 | 936,604 | 40 | 0 | xhtml |
| C-22 | legislation | it | 20 | 1,447,058 | 44 | 0 | xhtml |

Tables by route: html 3,300, xhtml 2,585, pdf-local 91 (sum 5,976); without a header row 0 on every route.

### Database size

Method: `financial_report@1` (512 tokens, overlap 64), so about ceil((tokens − 64) / 448) chunks per document; storage by Legal's method (`eval/reports/phase-10-live/corpus.md`, from the medical dry run): 14.5 KB per `vector(1536)` row, 1.37 KB plus 3.3 times the content per chunk row, 45 MB fixed, +20% update bloat; each extra `halfvec(1024)` profile 6.5 KB plus 0.28 KB per chunk plus the vectors. Record only, about ±25%.

| | estimate |
|---|---|
| chunks (default profile) | about 36,300, mean 447 tokens |
| baseline `openai-3-small-1536` | 0.79 GB (0.95 GB with bloat) |
| each extra 1024-dimension halfvec profile | 0.08 GB |
| baseline + three extra profiles | 1.19 GB |
| Supabase Pro included disk | 8 GB |

### Language report (D-17, A-03)

None of the 84 Chinese documents is a company annual report: decision 9 (c) read twelve issuers' terms and none admits evaluation use, so the Chinese part is regulator and standard-setter text (Ministry of Finance accounting department 76, CSRC rules 8), 359,152 tokens, under the composition's 1.8 M. Sources not used: C-11 and the issuer rows C-23 to C-34 (verdict not admitted); every other register row outside the composition table was not a corpus row of this plan. No language is under the group floor, so no thin line stands; Chinese meets the floor by groups (15 in DEV and in TEST) while holding few tokens.

### Publication and carry

Pushed to `ops/orchestrator-briefs` under `eval-finance/` (commit 76feb2c1; no text, no split, no marks, no contact): select.py 991c6a98e41188e8d2996411af924d071ac176db79e1baf8148eea807f015ec2, fetch.py eea57760ae2aa11938dc0c5d6f11049b57865d070a26304d4bdcdc188781d1ba, convert.py f52763417c8f995010ce19c8785fbb542fb7bf0a58d9f190278af8855ac59343, keys.py 0f63dd37c85bca3d157ea86b665cca72cc3957370d810f33ccea40279cd5a3c4, finalize.py 482315d3f408158205189d6dabc81dd52b5123573a08f88612320220b02db1ad, measure.py 41eca62964fcfb194c37aa0c5e1ccd3626d156c0e722dcdfa83c823228338bd4, net.py 6ee57ac5bb121a13d0e5ac2de4474754ea67dd6e3740b92781bddb2739f18d73 (the request client that select.py and fetch.py import), sources.json bb019e1726815773fd535aaf8b7beaf2c4d8d6d25963b32cd13bb7ff13777785 (v2, unchanged since 7cd2bd95), manifest-public.csv cb4e6bc5c452bf320b23a6d7e9375c41b94000c308778c212756c9f1f4e9a091.

manifest sha256: 84d0b7803f42e5bf091da2987a5f4eea207cdaedf0828922ffb93347f7a48f4a
manifest-public sha256: cb4e6bc5c452bf320b23a6d7e9375c41b94000c308778c212756c9f1f4e9a091

Carry archive (scratch of this session, `carry/corpus-carry.tar.gz`): sha256 12ba5ccd27bbac3a1c483dff164683c3368117885d247be70681a4833d338b40; holds `md/`, `meta/`, `manifest.csv`, `manifest-public.csv`, `licences.md` and `work/` (originals under `src/` stay in this container only). `manifest.csv`, `work/public-overlap.json` and the Markdown stay private; the bucket copy is plan 11-05's (rule G2-8).

Contact search (`env-present SEC_EDGAR_USER_AGENT --absent-from` over the private corpus directory, the scratch directory, the record directory and the ops-branch files of this plan, before the archive and the last commit; the address in plan 11-01's two records was replaced on this branch in 904c2d52, mirroring 4a3dd17b on `exec/11-01`):

sec contact in files: none (8440 files read)

### Attribution kept with the corpus

- C-01: Source: U.S. Securities and Exchange Commission, EDGAR.
- C-02: Source: filings.xbrl.org (XBRL International); filings from the officially appointed mechanisms; used for evaluation only (owner decision 10 (a)).
- C-09: Source: European Central Bank.
- C-12: Source: Board of Governors of the Federal Reserve System.
- C-14: Source: European Banking Authority.
- C-15: Source: European Securities and Markets Authority.
- C-17: 来源：中国证券监督管理委员会 (text unchanged, not sold).
- C-18: 来源：中华人民共和国财政部会计司.
- C-22: Source: EUR-Lex, © European Union, https://eur-lex.europa.eu.

paid calls: none
project calls: none
corpus recorded

decision 16 (11-02): (a) 2026-12-05T09:56 [owner, typed in session session_01Jf64a4s7qpSGkNLtr2JaPK, words "Choose a"]
plan 11-02 resumed after: line 'sec contact in files' (owner decision 16 (a))
earlier attempt (2026-12-04T23:13): stopped at line 'sec contact in files': the registered helper read every value starting with "none" as unanswered unless `--allow-open` was given. Repair: branch `fix/phase11-checks-none-line` (fix commit 5c3b07b0, tip 3317b2a0) merged into `exec/11-02` (merge adcd06c8). With it, `line` counts a value that matches the line's own `--match` pattern as answered and still reads placeholders as unanswered. The task 4 verify was then run again as written.

## Private copy and restore (2026-12-05)

Owner override of rule V-9 for this one step: 「批准上传到 eval-artifacts，允许使用代理凭证」 [owner 2026-12-05T11:03, typed in this session], after 「财务语料存到 eval-artifacts」 [owner, orchestrator session, relayed]. Object rows: `eval/reports/phase-11-live/corpus-upload.md`.

corpus copy: eval-artifacts/finance-corpus/2026-12-05/ (228 objects, 673,684,864 bytes, round-trip match on every object)

What the prefix holds:
- `carry/corpus-carry.tar.gz` (sha256 12ba5ccd27bbac3a1c483dff164683c3368117885d247be70681a4833d338b40): `md/`, `meta/`, `manifest.csv`, `manifest-public.csv`, `licences.md`, `work/`, everything a later plan reads from `PRIV/corpus` except the originals.
- `src/<row>/<name>.gz`: each original under `PRIV/corpus/src/`, gzip-compressed, one object per file (216 files). Five ESEF originals above the project's upload limit are stored as `src/C-02/<name>.gz.part-NN` (40 MB parts, `SHA256SUMS.parts`).
- `SHA256SUMS` (hashes of the uploaded objects, with the whole `.gz` hash for the five split files), `SHA256SUMS.originals` (hash of each original after decompression; equal to `sha256_source` in the manifest).

Restore (plans 11-03, 11-05, 11-06, 11-07; "restore or rebuild, then `K md-tables`"):
1. Download the prefix with the finance storage credential into a scratch directory.
2. `sha256sum -c SHA256SUMS.parts`; join each split file with `cat <name>.gz.part-* > <name>.gz`; then `sha256sum -c SHA256SUMS`.
3. Extract `carry/corpus-carry.tar.gz` into `eval/golden/private/finance/corpus/`; this gives `md/`, `meta/`, `manifest.csv`, `work/` at the paths the manifest's `md_path` names.
4. When a plan needs originals, `gunzip` each `src/**/*.gz` into `eval/golden/private/finance/corpus/src/` and check them with `SHA256SUMS.originals`.
5. Run `phase11_checks.py md-tables --manifest eval/golden/private/finance/corpus/manifest.csv --root eval/golden/private/finance/corpus --record eval/reports/phase-11-live/corpus.md` and `sha` on `manifest.csv` against `manifest sha256`; a file that differs is `plan <id> stopped: corpus files differ from the manifest`.
