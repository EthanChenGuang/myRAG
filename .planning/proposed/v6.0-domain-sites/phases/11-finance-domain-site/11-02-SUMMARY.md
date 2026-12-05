---
phase: 11-finance-domain-site
plan: 02
status: done (corpus recorded; resumed after owner decision 16 (a))
branch: exec/11-02
base: 2fcbc29e + exec/11-01 (655370af) + exec/11-08 (c24517df)
date: 2026-12-04
---

# Plan 11-02 summary: finance corpus

**Resumed and closed (2026-12-05T09:56).** The owner answered decision 16 (a) in this session ("Choose a"). `fix/phase11-checks-none-line` (tip 3317b2a0, fix 5c3b07b0) was merged into `exec/11-02` (merge adcd06c8, which also brings in `main` at 9fd4f8a5). The stop line became `plan 11-02 resumed after: ...`. The task 4 verify then passed exactly as written, and `stop-answers` passes. The text below describes the state at the stop; every item in it still holds, except that the stop is resolved.

All four tasks ran. The first attempt stopped at the registered size wait (29.5 M tokens > 20 M, D-22). The owner answered (a), "D-22 选 (a)：用缩减后的来源列表重新抓取，继续任务 4" (2026-12-04T23:08, typed in this session). A v2 source list was pushed, and selection, download, conversion and split were run again from it. Task 4 completed and the record carries `corpus recorded`. The task 4 verify fails on one line only, and the cause is the registered helper, not the corpus: `line --label 'sec contact in files' --match '^none ...'` rejects any value starting with "none" unless `--allow-open` is given, and the verify line gives none. Under the exit rules this is written as `plan 11-02 stopped: line 'sec contact in files' ...`, which needs owner decision 16, or a helper fix commit and then decision 16 (a).

## Results (v2 corpus)

- Decisions read by value: 5 (a), 9 (c), 10 (a), 15 (a); D-22 answered (a). `sec contact: supplied`.
- Sources used: C-01, C-02, C-09, C-12, C-14, C-15, C-17, C-18, C-22. Not used: C-11 and C-23 to C-34 (verdict not admitted; 12 Chinese issuer pages read under 9 (c), none admits eval). Register 74 rows.
- Requests: 724 in total (56 probe, 319 list, 349 fetch), all under v1. The v2 run needed none: every v2 document was already on disk. No HTTP 429, no refusal, no paid call, no project call. sec.gov answered 200 with the declared contact.
- 212 documents, 16,223,501 tokens: zh 84 docs / 359,152 tokens; en 68 / 7,918,249; it 60 / 7,946,100. Research estimates were zh 1.8 M, en 5.9 M, it 6.0 M. No language holds 20% of documents or less.
- 150 groups: train 89, dev 31, test 30 (59.3 / 20.7 / 20.0%); by tokens 63.0 / 15.6 / 21.4%. Per language (train/dev/test): zh 45/15/15, en 29/12/9, it 32/10/11. No language is thin.
- G5-10 PASS, with 3 never-TRAIN groups: AAL (test), AAP and AAPL (dev); finqa 3, docfinqa 3, convfinqa 2, vidore-fin 0. G5-11 PASS.
- 34 en-it pairs, 0 en-zh, 0 it-zh.
- 5,976 tables, 0 without a header row: html 3,300, xhtml 2,585, pdf-local 91.
- pdf-local documents: it 22 (Italian is short without them: 7 DEV and 6 TEST groups); en 0; zh 0.
- Personal-data screen: 212 screened, 0 dropped. Officer data published by law in en 26 and zh 9 documents (owner item).
- Chinese script: hans 84, hant 0, ambiguous 0.
- Database estimate: about 36,300 chunks; 0.95 GB baseline with bloat; 1.19 GB with three extra profiles; 8 GB disk.
- manifest sha256 84d0b780…; manifest-public sha256 cb4e6bc5…; carry archive (scratch `carry/corpus-carry.tar.gz`) sha256 12ba5ccd27bbac3a1c483dff164683c3368117885d247be70681a4833d338b40.
- Contact search: `sec contact in files: none (8440 files read)`. The address in plan 11-01's two records was replaced on this branch (904c2d52), mirroring 4a3dd17b.

## Pushed to `ops/orchestrator-briefs` under `eval-finance/`

sources.json v1 (f6d4abbd, 711013117d…), superseded by v2 (7cd2bd95, bb019e1726815773fd535aaf8b7beaf2c4d8d6d25963b32cd13bb7ff13777785). Scripts and public manifest in commit 76feb2c1:
- select.py 991c6a98e41188e8d2996411af924d071ac176db79e1baf8148eea807f015ec2
- fetch.py eea57760ae2aa11938dc0c5d6f11049b57865d070a26304d4bdcdc188781d1ba
- convert.py f52763417c8f995010ce19c8785fbb542fb7bf0a58d9f190278af8855ac59343
- keys.py 0f63dd37c85bca3d157ea86b665cca72cc3957370d810f33ccea40279cd5a3c4
- finalize.py 482315d3f408158205189d6dabc81dd52b5123573a08f88612320220b02db1ad
- measure.py 41eca62964fcfb194c37aa0c5e1ccd3626d156c0e722dcdfa83c823228338bd4
- net.py 6ee57ac5bb121a13d0e5ac2de4474754ea67dd6e3740b92781bddb2739f18d73 (the request client select and fetch import; a seventh file the plan's list does not name)
- manifest-public.csv cb4e6bc5c452bf320b23a6d7e9375c41b94000c308778c212756c9f1f4e9a091

## Gates run

- Task 1 verify: pass. Task 2 verify: pass (v1, and again on v2). Task 3 checks (`overlap`, `split-check`, `pairing`, `md-tables`, `count` on screen and requests, `split written`): pass on v2.
- Task 4 verify: every clause passes except `line 'sec contact in files'`, which fails on the helper defect above; it passes with `--allow-open`. `stop-answers` now fails by design, because the stop line stands.
- No product path or package file changed; tsc not run (no code change).

## Not run

Nothing of the plan is unrun. The stop concerns a check's grammar only.

## Scratch packages (venv in the session scratchpad, `--no-deps`, all older than 14 days)

tiktoken 0.9.0, regex 2024.11.6, requests 2.32.3, urllib3 2.2.3, idna 3.10, certifi 2024.8.30, charset-normalizer 3.4.0, pdfplumber 0.11.4, pdfminer.six 20231228, pypdfium2 4.30.0, pillow 11.0.0, cryptography 43.0.3, cffi 1.17.1, pycparser 2.22, defusedxml 0.7.1. tiktoken fetched its `cl100k_base` file from its own host once; that is not a source request and is not in the request log.

## Deviations

1. C-01: XOM has no 10-K under its current registrant and no reserve fits the two-per-sector cap, so 19 issuers. v2 gives 22 filings: one year for 16 issuers, two years for AAL, AAP and AAPL.
2. C-02: A2A not in the repository (only a subsidiary); Telecom Italia was the reserve under v1. Under v2, Snam's fiscal-2024 report pair exceeds the 200 MB per-file cap, so 9 issuers (10 Italian reports, 6 English pairs).
3. C-17: annual reports and question-and-answer documents not resolved; 8 rules only.
4. C-14: 7 of 15 EBA guidelines found with an Italian version.
5. C-18: 4 Ministry pages hold their text only in attachments, which were not listed. Chinese has no PDF-only candidate and stays at 0.36 M tokens.
6. Financial Stability Report issues were fetched twice (prefix fix); both fetches are in the log.
7. Two `select.py` defects were fixed during the first selection from saved listings (a reserve for an issuer without a filing; ESEF name matching and language suffix). v2 parameters were added for the years and issuers taken.
8. `net.py` was pushed beside the six named scripts; the corpus cannot be rebuilt without it.

## Open owner items

1. Decision 16 for the stop on `line 'sec contact in files'` (helper defect; the corpus and every other check are complete). Suggested fix: a helper commit that accepts `none (<n> files read)` for this label, or `--allow-open` in the verify line.
2. Chinese is token-thin (0.36 M) and holds no company report.
3. Officer data published by law in en 26 and zh 9 documents.
4. The corpus (originals under `src/`) exists only in this container. The carry archive (Markdown, side files, manifests, work files) is in this session's scratch until plan 11-05 uploads it.
