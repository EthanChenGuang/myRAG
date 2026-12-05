---
phase: 11-finance-domain-site
plan: 08
status: complete
requirements: [DOM-08, DOM-10]
commits: [fcbee36f, 157caa57, a0a6cd22]
---

# Plan 11-08 summary: licence register, egress register, public identifier lists

Closed with `registers recorded`. Records: `eval/reports/phase-11-live/resources.md` and `eval/reports/phase-11-live/egress.md`. Gate commit 9875ce98ade4873d4c52ad7c9efd26c190d1f65b (`pushed`: ok before the first page was opened).

## Row counts per table

- Terminology T-01 to T-09: 9 rows. Corpus C-01 to C-22: 22. Benchmarks B-01 to B-16: 16. Models M-01 to M-15: 15. `licence register recorded: 62 rows`.
- Egress E-01 to E-07: 7 rows (`egress register recorded: 7 rows`).
- Verdicts (admitted / unclear / not admitted / not applicable):
  - T: eval 4/3/2/0, train 3/4/2/0, serve 3/4/2/0
  - C: eval 11/5/6/0, train 6/7/9/0, serve 7/6/9/0
  - B: eval 6/2/8/0, train 0/0/16/0 (D-26), serve 0/0/0/16
  - M: eval 13/0/2/0, train 8/0/2/5, serve 10/3/2/0

## Rows not admitted for `eval`, with reason

- T-01 not admitted (commercial and AI use need an IFRS licence); T-02 unclear (labels are the IFRS Foundation's; ESMA sends third-party copyright to its holder; the 2019/815 annex carries no notice of its own); T-04 unclear (taxonomy package and the notice inside its files not located on the ministry's site; page footer read); T-05 not admitted (OIC: redistribution needs written authorisation); T-06 unclear (no reuse wording).
- C-04 not admitted (1Info: personal non-commercial use only; eMarket Storage HTTP 403); C-05 unclear (cninfo: no reuse wording); C-06, C-07 unclear (SSE, SZSE: non-commercial purposes only); C-08 not admitted (HKEX forbids text and data mining, AI training and validation named); C-11 unclear (PBoC: only licensed media and sites); C-13 unclear (BIS: non-commercial); C-16 (IMF), C-19 (IFRS education), C-20 (OIC), C-21 (EFRAG) not admitted.
- B-04, B-05, B-07, B-08, B-09, B-10, B-15 not admitted (non-commercial); B-06 unclear (card HTTP 401, page HTTP 404); B-11 unclear (64 FinMTEB component cards state no licence); B-16 not admitted (FinanceBenchRetrieval derives from B-04; FinQARetrieval alone would be admitted).
- M-14 not admitted (non-commercial or no licence; `philschmid/bge-base-financial-matryoshka` alone would be admitted, English only); M-15 not admitted (non-commercial).

## Wordings changed since the research

- **T-09 and C-10 Banca d'Italia**: the copyright page now has "Condizioni generali di riutilizzo": site information may be used freely without authorisation, with source, accuracy, marked derivations, no framing in other applications, and a sale notice; authored publications still need written authorisation. Research had "personal use only". Now eval admitted (not authored publications); train and serve unclear. Owner item.
- **T-07 IATE**: the legal notice now says the download data "is not copyright protected" and may be reproduced for non-commercial or commercial dissemination, download file only; the credit line quoted from Legal's register was not found. Verdicts stay admitted (download file only).
- **C-07 SZSE**: the legal page was read today (research: not reached); same non-commercial wording as SSE. Verdicts: eval unclear, train and serve not admitted.
- **C-04**: 1Info disclaimer read today (research: application shell): personal non-commercial use only. Row moves from unclear to not admitted.
- **B-15 MultiFin**: the authors' README was read today: CC BY-NC 4.0. Moves from unclear to not admitted.
- **C-22 / T-02**: the IFRS-adopting act (CELEX 32023R1803) carries "Reproduction allowed within the European Economic Area. All existing rights reserved outside the EEA"; such acts stay excluded from C-22. The ESEF RTS (2019/815) carries no notice of its own for the IFRS-derived labels, so T-02 stays unclear.
- **C-08 HKEX**: the clause the research quoted now also names AI training, fine-tuning and validation. The research's quote is still on the page. Verdict unchanged.
- **M-08 Voyage rerankers**: the page now states multilingual support for `rerank-3` and `rerank-3-lite`. This changes the languages column only.
- **E-06 Anthropic**: added for rule V-16. Message Batches results are kept 29 days, and batches are "Not ZDR eligible".
- **Two points the research left open, as found**: the OpenRouter zero-retention notice is still there, and OpenRouter's page text lists no embedding model. OpenAI's own table marks `/v1/embeddings` as eligible for zero retention.

## Suitability per set

suitable: B-01, B-02 (first turns), B-03, B-13 (whole-filing variant of FinQA), B-14 (its translated queries are a derived probe). auxiliary: B-12 (general web search). not opened: B-04, B-05 (names only, as reserve), B-06, B-07, B-08, B-09, B-10, B-11, B-15, B-16. No Italian and no Chinese finance set is both admitted and suitable; the reasons are in the record (DOM-12).

## Identifier lists

| set part | examples read | identifiers | without issuer or year |
|---|---|---|---|
| finqa dev | 883 | 224 | 0 |
| finqa test | 1147 | 278 | 0 |
| convfinqa dev | 421 | 173 | 0 |
| docfinqa dev | 780 | 197 | 19 |
| docfinqa test | 922 | 241 | 4 |
| reserve (FinanceBench only) | 150 | 74 | 0 |
| vidore-fin test (optional) | 6 | 6 | 0 |

- 249 identifiers were moved to test by the cross-set rule.
- tatqa is not listed: its files do not name the reports.
- `public-ids.json` sha256 97c78c04bdb8f2531b722f34373356a4292baa67ea2209e32d931321bb376d18.
- Pushed to `ops/orchestrator-briefs` at b4f763758ef9fd5c994a88013a8eb4c2067d3b5c:
  - `eval-finance/public_ids.py` sha256 edee2c038aa1558eee7e1da3b74d3e04c2c57e345c0883b692c2511b43cbd352
  - `eval-finance/public-ids.json`, the same hash as above
- No benchmark text was kept.

## Chinese issuer pages

`Chinese issuer pages: not read (decision 9 not answered when plan 11-08 ran)`: `eval/reports/phase-11-live/README.md` does not exist on this branch, because plan 11-01 writes it. The owner's answer (c) in 11-CONTEXT A-17 therefore reaches plan 11-02 task 1, which reads the issuer pages by the same rule.

## Gates run

- Task 1 automated verify (`pushed`, `gate commit`, `registered before run`, `register` count 62, 16 suitability lines, `jsonl` on the wording note with 62 lines, nothing private tracked): pass.
- Task 2 automated verify (`register --use eval B-01 B-02 B-13`, `public-ids` with hash, moved and count records, `benchmark text kept: none`, tatqa not-listed line, vidore-fin count, `public identifier lists recorded`, `on-branch`): pass.
- Task 3 automated verify (`stop-answers`, egress `register` count 7, the evaluation statement, `Chinese issuer pages` in its README-absent form, register count, `paid calls: none`, `project calls: none`, `registers recorded`, no product or package path changed): pass.

## Not run

- The repository's TypeScript, vitest and CI checks: no product, script, config or package file changed (rule V-3).
- Issuer pages: see above (rule G5-8).
- FinDER was not read for the reserve: its data file has no column that names the filing (feature list read through the dataset viewer, file not opened). The reserve rests on FinanceBench, 150 examples against a floor of 135.

## Scratch packages

None. `public_ids.py` uses the standard library only. The pages were read with the plain client and the pre-installed Chromium (Playwright). Nothing was installed.

## Deviations

1. **DocFinQA keys.** The DocFinQA files carry no id and no company field (Context, Question, Program, Answer). Each example takes the ticker and year of the FinQA example that has the same question after whitespace normalisation. The FinQA authors' train, dev and test files were read in memory for that map only, and the train file gives no entries. Unmatched or ambiguous examples count as without issuer or year: 19 in dev, 4 in test. Plan 11-02 should know that these keys are inferred this way.
2. **SEC and filings.xbrl.org pages were read through the session's fetch tool.**
   - `sec.gov`: the site's firewall (Akamai, "Request Rate Threshold Exceeded") refused both the plain client and the headless browser from this network.
   - `filings.xbrl.org`: it answered HTTP 429 to one plain request, and no further plain request was sent to it.
   - The research did the same. The wording was copied verbatim from the fetch tool's answer. Plan 11-02 will meet the same firewall on `sec.gov` unless its declared User-Agent passes.
3. **FinQA and ConvFinQA revision.** These are recorded as branch `main` as served on 2026-12-04, with the sha256 of each file. No commit id is recorded because the GitHub API and `github.com` are closed to this session; only `raw.githubusercontent.com` is reachable.
4. **The private wording note is JSON Lines in a `.md` file**: one object per row with the address, the date, a short wording and the verbatim sentences extracted from the saved page. This shape follows the `jsonl` check of the verify.

## Open owner items

- Banca d'Italia (T-09, C-10): the new reuse conditions admit evaluation. Are they enough for train or serve?
- T-07 IATE: the changed notice wording still admits the download file. The export needs EU Login (owner step).
- C-02 serve and train (decision 10), C-03, C-17 serve and train: as in the research.
- C-01: `sec.gov` refuses this network's undeclared requests. Plan 11-02 needs `SEC_EDGAR_USER_AGENT`, and possibly a network the firewall accepts.
- Blocked hosts:
  - `sec.gov`: firewall
  - `filings.xbrl.org`: HTTP 429
  - `www.emarketstorage.it`: HTTP 403
  - `huggingface.co/datasets/Linq-AI-Research/FinanceRAG`: HTTP 401/404
  - `github.com`: closed by the session proxy outside the repository scope
  - `kjs.mof.gov.cn`: intermittent HTTP 502
