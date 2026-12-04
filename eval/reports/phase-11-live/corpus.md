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
