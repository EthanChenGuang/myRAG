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
