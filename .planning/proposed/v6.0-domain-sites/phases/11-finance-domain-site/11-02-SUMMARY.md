---
phase: 11-finance-domain-site
plan: 02
status: waiting for the owner (corpus above 20 M tokens, D-22)
branch: exec/11-02
base: 2fcbc29e + exec/11-01 (655370af) + exec/11-08 (c24517df)
date: 2026-12-04
---

# Plan 11-02 summary: finance corpus (waiting at the size stop)

Tasks 1, 2 and 3 ran. The run ended at the registered wait `waiting for the owner: corpus above 20 M tokens (D-22)`: the manifest holds 29,487,764 tokens. Nothing was trimmed. Task 4 (measure, publish scripts, carry archive, `corpus recorded`) has not run. The record is `eval/reports/phase-11-live/corpus.md`; the corpus, manifest and work files are under `eval/golden/private/finance/corpus/` (git-ignored, 3.1 GB in this container).

## Results

- Decisions read by value: 5 (a), 9 (c), 10 (a), 15 (a). `sec contact: supplied` (the value is in no file this plan wrote).
- Chinese issuer pages (decision 9 (c)): 12 issuers, short list pushed before any page opened (f3f6dce8); rows C-23 to C-34 appended (e68da832); none admitted for `eval` (3 personal or non-commercial use only, 2 written consent needed, 7 no reuse wording or page not reachable). Register now 74 rows.
- Sources used: C-01, C-02, C-09, C-12, C-14, C-15, C-17, C-18, C-22. Not used: C-11 and C-23 to C-34 (verdict not admitted).
- Probes: every route answered; sec.gov answered HTTP 200 with the declared contact (no firewall refusal); EUR-Lex HTML answered 202 (browser challenge), so Cellar was used.
- Requests logged: 724 (56 probe, 319 list, 349 fetch). No HTTP 429, no refusal, no paid call, no project call.
- Documents in the manifest: 251. zh 84 docs / 359,152 tokens / groups 45-15-15; en 92 / 13,362,912 / 27-12-13; it 75 / 15,765,700 / 36-11-12 (train-dev-test). Research estimates: en 5.9 M, it 6.0 M, zh 1.8 M. The ESEF reports alone hold 18.6 M tokens.
- Groups 156: train 91, dev 32, test 33 (58.3 / 20.5 / 21.2%); by tokens 51.1 / 21.9 / 27.0%. G5-10: PASS (never-TRAIN groups 5: AAL test; AAP, AAPL dev; BAC, JPM test by name, ViDoRe). G5-11: PASS.
- Pairs: en-it 42; en-zh 0; it-zh 0.
- Tables: 10,070 kept, 0 without a header row. Per route: html 5,498 (SEC 5,111, Fed 248, ECB 138, Ministry 1, CSRC 0), xhtml 4,481 (ESEF 4,397, EUR-Lex 84), pdf-local 91.
- pdf-local documents: it 22 (fetched because Italian had 7 DEV groups before them); en 0; zh 0.
- Personal-data screen: 251 screened, 0 dropped; officer data published by law in en 46, zh 9, it 4 documents (owner item).
- Chinese script (measured, not yet recorded by task 4): hans 84, hant 0, ambiguous 0. `languages at or below 20% of documents`: none.
- Database estimate (not yet recorded): about 65,900 chunks at 512/64; 1.68 GB baseline with bloat; 2.11 GB with three extra profiles; 8 GB disk.

## Gates run

- Task 1 verify (its branches for 5 (a), 9 (c), 10 (a), 15 (a)): pass. Task 2 verify: pass. Task 3 checks: `overlap`, `split-check`, `pairing`, `md-tables`, `count` on screen and requests: all ok. Task 3's final `split written` is not written (size stop), so the task 3 verify as a whole does not pass yet, by design of the wait.
- No code changed under product paths; tsc not run (no code change).

## Not run

- Task 4 (measure lines, `manifest-public.csv`, scripts pushed to `eval-finance/`, carry archive, contact search, `corpus recorded`): the size stop ends the run before it.

## Scratch packages (venv in the session scratchpad, `--no-deps`, all older than 14 days)

tiktoken 0.9.0, regex 2024.11.6, requests 2.32.3, urllib3 2.2.3, idna 3.10, certifi 2024.8.30, charset-normalizer 3.4.0, pdfplumber 0.11.4, pdfminer.six 20231228, pypdfium2 4.30.0, pillow 11.0.0, cryptography 43.0.3, cffi 1.17.1, pycparser 2.22, defusedxml 0.7.1. tiktoken fetched its `cl100k_base` file from its own host once (not a source request; not in the request log).

## Scripts (scratch only until task 4 pushes them)

sources.json 7110131… (on `ops/orchestrator-briefs`, f6d4abbd); select.py 4541173…; fetch.py eea5776…; convert.py f527634…; keys.py 0f63dd3…; finalize.py 4823152…; measure.py 41eca62…; net.py (request client) 6ee57ac…; scratch archive `carry/scripts-pending.tar` f4071b1…. If this container is reclaimed before task 4, the scripts are lost with the corpus: the continuation must run in this container or rebuild from scratch.

## Deviations

1. C-01: XOM has no 10-K under its current registrant (CIK 2115436); no reserve fits the two-per-sector cap: 19 issuers, 38 filings.
2. C-02: A2A not in the repository (only a subsidiary); Telecom Italia (first reserve) taken. One issuer's fiscal-2024 Italian and English reports exceed the 200 MB per-file cap (not fetched).
3. C-17: annual reports and Q&A of `sources.json` not resolved; eight rules only.
4. C-14: 7 of 15 EBA guidelines found with an Italian version.
5. C-18: four Ministry pages hold their text only in attachments (no text); attachments were not listed, so Chinese has no PDF-only candidate and stays at 0.36 M tokens.
6. Financial Stability Report issues fetched twice (prefix fix); both in the log.
7. Two `select.py` defects fixed during selection from saved listings (reserve when an issuer has no filing; ESEF name matching and language suffix); no source request was repeated for them.

## Open owner items

1. **D-22 size stop**: 29.5 M tokens > 20 M. The registered ways forward are the owner's: a changed source list (new `sources.json` pushed before a refetch, e.g. fewer or one-year ESEF issuers) or a higher size stop (a new commit of the gates and the helper).
2. **Contact address in plan 11-01's files**: the address part of the SEC contact stands in `eval/reports/phase-11-live/README.md` line 14 and `operations.md` line 15 (the Supabase organisation name), pushed by plan 11-01. Task 4's contact search will name them and, as they are already pushed, the plan would stop with `contact written to a file`. Needs an owner or orchestrator decision (clean those lines on a branch this plan does not own, or accept).
3. Chinese is token-thin (0.36 M); decision 9 (c) gave no admitted issuer.
4. Officer data published by law (en 46, zh 9, it 4 documents).
