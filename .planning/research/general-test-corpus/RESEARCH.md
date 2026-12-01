# General-site test corpus: public documents and questions

**Status:** PROPOSED (branch `quick/general-test-corpus-research`, 2026-11-28). Research only: nothing was downloaded into the repo, and nothing was written to PROD, EVAL or any other project.
**Scope:** the general site (PROD, myrag.laoxiang.app; `RAG_PIPELINE=v2`, lexical on, Voyage reranker, strict; languages en, zh, it, primary en). The medical, legal and finance sites are out of scope.
**Verification marks:** **V** = read today on the publisher's or authors' own page; **L** = only the licence label or card metadata was seen, not the licence text; **S** = search snippet of the primary page; **U** = unverified. The permission readings are ours, not legal advice.

## 1. Conclusion

1. No public benchmark covers en, zh and it with real documents, gold evidence and no-answer items. The pack has to be composed, and about 60% of the questions have to be written by us.
2. The documents can all come from sources whose terms allow commercial reuse: four document families with official en, zh and it editions (Creative Commons legal code, W3C WCAG, US Social Security publications, the Italian Constitution), plus EUR-Lex (en, it), UN symbol documents (en, zh, with real scans), ISTAT, WIPO and Wikipedia.
3. Most well-known document benchmarks are unusable for us. DocVQA, InfographicVQA, CRAG, FinanceBench, MMLongBench-Doc, RGB and MultiHop-RAG are non-commercial, research-only or carry uncleared document rights (section 3.4).
4. Recommended home for the documents: `myrag-staging`, configured like PROD, for every measured run; plus a small smoke pack in a dedicated test organisation on PROD, loaded only on the owner's go. Not EVAL (section 5).
5. Recommended size: about 130 documents and 420 questions (section 4). All sources are free; the cost is review time, roughly 35 to 45 hours, and native review for zh and it.
6. The rule the brief calls "D-37" is two rules in the repo. The freeze is Phase 1 D-14 and Phase 5.1.1 D-21; Phase 4.2 D-37 is the pre-registration rule. Both apply (section 6).

## 2. What the pack must prove, and what exists today

The Core Value needs four proofs: correct answers with accurate citations, clear refusals, en/zh/it plus cross-lingual, and both across real formats and question types.

What the repo already has is synthetic only: 524 items in `eval/fixtures/golden.jsonl`, 148 in `eval/fixtures/ingest/golden-ingest.jsonl` and 45 in `eval/fixtures/domain/golden.jsonl`, all `synthetic_fixture`. They prove wiring. They never count in a `real` gate population, and no real or public-document set exists for the general site.

Set rules the pack must satisfy (`eval/config/quality-gates.json`, `eval/config/gate-population.json`):

| Rule | Value |
|---|---|
| Items per language | at least 20 |
| No-answer share | at least 0.15, target 0.20 |
| Per-slice n for a ceiling or slice-drop rule | at least 10 |
| Real gate population | at least 100 approved items with provenance `production`, `human` or `historical` in the gated split |
| Stale share | at most 0.10; re-review every 90 days |

## 3. Sources

### 3.1 Documents with official en, zh and it editions (use)

| Source | Terms | Formats | Value | Mark |
|---|---|---|---|---|
| Creative Commons 4.0 legal code (`creativecommons.org/licenses/by/4.0/legalcode.en`, `.it`, 简体中文) | CC0: "This allows anyone to reuse those texts for any purpose"; trademarks reserved | HTML, 5 to 10 pages each | Parallel clauses in three languages; near-identical licences (BY, BY-SA, BY-NC) give natural near-miss questions | V |
| W3C WCAG 2.0 and 2.1, authorised translations (`w3.org/Translations/WCAG20-it/`, `WCAG21-it/`, `wcag20-zh/`, `WCAG21-zh/`); WCAG 2.2 in en and it only | W3C Document Licence: copy "for any purpose and without fee"; keep the notice and link; no modified versions | Long structured HTML, 60 to 100 printed pages | Two dated versions in all three languages: versioned and temporal questions | V |
| US Social Security Administration publications (`ssa.gov/multilanguage/`; e.g. `EN-05-10003`, `IT-05-10003`, `CH-S-05-10003`) | US federal work, public domain; citing the source is customary | Born-digital PDF, 2 to 30 pages, tables of amounts | Same publication number per language; reissued yearly, so numeric and temporal questions | V |
| Constitution of the Italian Republic (Senate and Constitutional Court editions, it, en, zh) | English edition reported as CC BY 4.0; the Chinese edition's licence line was not read | PDF, dated editions | Long legal text in three languages | S for en; **U for zh** |

### 3.2 Two-language and single-language documents (use)

| Source | Terms | Languages | Formats and value | Mark |
|---|---|---|---|---|
| EUR-Lex through the Cellar endpoint | Decision 2011/833/EU: reuse "for commercial or non-commercial purposes"; acknowledge the source, do not distort; logos and third-party content excluded | en, it | PDF, HTML, Formex XML; long acts with tables and annexes; dated consolidated versions (e.g. `32016R0679` and `02016R0679-20160504`) | V (the EUR-Lex notice page itself blocked the fetch) |
| UN symbol documents (`documents.un.org/api/symbol/access?s=<SYMBOL>&l=<en\|zh>&t=<pdf\|doc>`) | ST/AI/189/Add.9/Rev.2: documents issued under a UN symbol are "left in the public domain" | en, zh | Born-digital PDF and DOCX; pre-1993 documents are real scans, image-only or with a noisy OCR layer; `/Rev.n` and `/Add.n` series | V |
| ISTAT reports | CC BY 4.0 | it, some en | Table-heavy statistical PDFs | V |
| WIPO publications | CC BY 4.0; no logo use; third-party content excluded | en, zh | Long reports with captioned figures | V |
| FAO, ILO, OECD, World Bank titles | CC BY 4.0 only on recent titles; older ones NC | en, zh | Check each PDF's imprint before use | V / S |
| Wikipedia en, zh, it (dumps or `wikimedia/wikipedia`) | CC BY-SA 4.0 and GFDL; attribution by link, licence notice | all three | Full articles; revision history; the corpus behind most QA benchmarks | V |

Do not use: UN sales publications and website content (personal non-commercial use only), WHO (CC BY-NC-SA), IMF (no bulk download, non-commercial), the Vatican site (personal non-profit use only), TED transcripts (CC BY-NC-ND), Chinese government white papers ("All rights reserved"; only laws and their official translations are exempt under Copyright Law Art. 5).

### 3.3 Question sets (use)

| Set | Licence | en / zh / it | What it gives | Limits | Mark |
|---|---|---|---|---|---|
| MKQA (Apple) | CC BY-SA 3.0 | yes / zh_cn / yes | 10,000 parallel questions; 1,427 marked unanswerable | No passages and no evidence ids; "unanswerable" must be re-checked against our knowledge base | V |
| Belebele (Meta) | CC BY-SA 4.0 | yes / Hans / yes | 900 questions over 488 parallel passages per language; cross-lingual pairs by id | Multiple choice; short passages; test-only by its own terms | V |
| MLQA (Facebook) | CC BY-SA 3.0 | yes / yes / no | Ready zh-question-over-en-context files with gold spans | Paragraphs only; no no-answer items | V |
| MIRACL and NoMIRACL | Apache-2.0; passages are Wikipedia | yes / yes / no | Human relevance judgements; NoMIRACL has human-judged no-answer queries | No answer strings; no-answer is relative to the judged passages | L |
| MuSiQue (and MuSiQue-Full) | CC BY 4.0 | en | 2 to 4 hop questions; each paired with an unanswerable twin | English only; Wikipedia paragraphs | V |
| FRAMES (Google) | Apache-2.0; Wikipedia | en | 824 multi-hop, numerical, tabular and temporal questions | Ships URLs only; articles have drifted since 2024 | L |
| TimeQA | BSD-3 | en | Time-evolving facts | English only | V |
| T²-RAGBench, TAT-DQA | CC BY 4.0 | en | Table and numeric questions; original report PDFs shipped | Report copyright stays with the companies; treat as conditional | V / L |
| DUDE | CC BY 4.0 (card tag) | en | 5,019 multi-page PDFs, scanned and born-digital; 12.7% not answerable | Documents "public domain or permissive" per the paper; spot-check each document; challenge-portal terms unread | L |
| MLDR (it), SQuAD-it | MIT (metadata); CC BY-SA 4.0 | it | Italian long documents; Italian gold passages | MLDR questions are GPT-generated; SQuAD-it is machine-translated | L / V |
| SQuAD 2.0, Natural Questions | CC BY-SA 4.0; CC BY-SA 3.0 | en | English no-answer items | Unanswerable only against one paragraph; saturated | V |

TyDi QA and XQuAD have no Italian, and TyDi has no Chinese; XOR-TyDi has neither. They add nothing over the sets above.

### 3.4 Checked and excluded

| Set | Reason | Mark |
|---|---|---|
| DocVQA, MP-DocVQA, InfographicVQA | Documents are tobacco-industry scans and web images with no commercial clearance; the challenge portal's terms could not be opened | U |
| CRAG | CC BY-NC 4.0; scraped web pages | V |
| MultiHop-RAG | ODC-BY covers annotations only; the corpus is 609 publisher news articles | V |
| RAGBench | Passages only, LLM-made labels; components include non-commercial MS MARCO | L |
| BEIR | No licence of its own; per subset: NQ, HotpotQA, FEVER and DBPedia are clean, MS MARCO and SciFact are non-commercial, several report none. English retrieval only, so low value here | V |
| FinanceBench, MMLongBench-Doc, Open RAG Bench, UniDoc-Bench, OHR-Bench, RGB | Non-commercial or research-only | V / L |
| SlideVQA | NTT evaluation-only agreement | V |
| FinQA, ConvFinQA | MIT and usable, but questions depend on their context; T²-RAGBench is the retrieval-ready rewrite | V |
| DuReader, CRUD-RAG, DomainRAG, DocBench, SituatedQA | No dataset licence, or document rights not stated | V |

One point applies to every CC BY-SA source: attribution and share-alike bind on distribution. A private knowledge base and internal evaluation do not trigger them, but answers shown to users that quote the text should link the source. Store each document's source URL and retrieval date in its metadata.

## 4. Recommended pack

### 4.1 Documents (about 130)

| Block | Source | en | zh | it | Format |
|---|---|---|---|---|---|
| Parallel licences | CC legal code, 3 licences | 3 | 3 | 3 | HTML |
| Parallel standard, two versions | WCAG 2.0, 2.1 (2.2 for en, it) | 3 | 2 | 3 | long HTML |
| Parallel pamphlets | SSA, 5 publications | 5 | 5 | 5 | born-digital PDF with tables |
| Constitution | Senate editions | 1 | 1 (after licence check) | 1 | PDF |
| EU acts | 4 acts, one with base and consolidated version | 5 | – | 5 | PDF and HTML, long, tables |
| UN documents | 5 modern symbol documents | 5 | 5 | – | PDF and DOCX |
| Scans | UN pre-1993 (en, zh); DUDE subset (en); our own rasterised it and zh-Hans PDFs | 8 | 4 | 4 | scanned PDF, with and without OCR layer |
| Tables | T²-RAGBench or TAT-DQA reports (en); ISTAT (it) | 8 | – | 4 | PDF |
| Captioned figures | WIPO reports | 3 | 3 | – | long PDF with images |
| Wikipedia | Articles behind the chosen MKQA, MLQA, MIRACL, MuSiQue and TimeQA items | 15 | 12 | 12 | HTML or DOCX export |

Totals: about 56 en, 35 zh, 37 it. Estimated 3,000 to 4,000 pages and under 10,000 chunks; the backfill dry run gives the real number before anything is written. That is an estimate, not a measurement.

### 4.2 Questions (about 420: en 150, zh 135, it 135)

| Type | Category in `GoldenItem` | Count | From public sets | Written by us |
|---|---|---|---|---|
| Single-hop | `general`, `exact_term` | 90 | MKQA, MLQA, MIRACL (zh, en) | Italian items; all items on the non-Wikipedia documents |
| Cross-lingual, six language pairs | `cross_lingual` | 72 | MLQA (zh over en), Belebele (all pairs) | Pairs over the parallel families, especially zh over it and it over zh |
| Multi-hop | `compound`, tag `multi_hop` | 45 | MuSiQue, FRAMES (en) | All zh and it; cross-document items over EU and UN texts |
| Table and numeric | `table`, `multi_step_calc` | 48 | T²-RAGBench (en) | SSA, ISTAT and EU annex tables in zh and it |
| Scanned | `scanned` | 30 | DUDE (en) | UN scans and our own it and zh scans |
| Versioned and temporal | `stale_version`, `version_compare` | 36 | TimeQA (en) | WCAG 2.0 against 2.1, GDPR base against consolidated, SSA yearly editions |
| Captioned images | `general`, tag `image_caption` | 15 | none | all |
| No-answer, half of them near-miss | `no_answer`, tag `near_miss` | 84 (20%) | NoMIRACL (zh, en), MuSiQue-Full, DUDE | All Italian; near-misses built from the look-alike documents |

The contract has no `multi_hop` or `near_miss` category, so both are tags, as the legal design does. No contract change is needed.

### 4.3 Gaps only we can fill

- Italian refusals. No public Italian no-answer set with gold passages exists. Build them by hold-out: keep the question, leave its document out of the knowledge base.
- Versioned questions in any language. No clean benchmark targets superseded versions.
- Tables, scans and captioned images in zh and it.
- Cross-lingual pairs between zh and it.
- Near-miss refusals: a question whose answer exists for a sibling document (another licence, another year, another version) but not for the one asked about.
- Evidence spans for every MKQA item, and a re-check of every imported "unanswerable" item against our corpus.

A caution on answer scores: Wikipedia, SQuAD and Natural Questions are in model training data, so a correct answer may come from memory. Strict refusal is decided before generation and is unaffected, but answer correctness on these items should be read together with citation validity. The SSA yearly figures and recent ISTAT reports are the least likely to be memorised.

## 5. Where the documents should live

Facts from the repo:

- PROD is recorded as multi-tenant (`.planning/OWNER-LIVE-RUNBOOK.md:4`). The live value of `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` on Vercel is not recorded in the repo; confirm it.
- In multi-tenant mode documents are isolated by organisation or personal workspace (`o:<uuid>`, `u:<uuid>`), enforced by RLS and by the tenant filter in retrieval. Any user can create an organisation.
- `RAG_DOC_ACCESS_GROUPS` is off on PROD, and switching it on is the pending owner step 04.3-54. Access groups are not needed for isolation in multi-tenant mode.
- PROD is on a Free-plan Supabase project with a 500 MB database and no automatic backups.
- The eval endpoint `/api/internal/rag/run` is off in production unless `RAG_EVAL_ENDPOINT_ENABLED=true`.
- `myrag-staging` is proposed, not created; its stated role is code-level live checks with "synthetic and test data only".
- EVAL (`myrag-medical-eval`) is becoming the medical pre-launch site. The proposed topology stops using it as a general test site.

| Option | Real users see test documents? | Tests the PROD configuration? | Other risk | Verdict |
|---|---|---|---|---|
| A. `myrag-staging`, env copied from PROD | No: separate project | Yes, if the switches and the Voyage key match | Has to be created; Free plan pauses after a week idle | Use for all measured runs |
| B. Dedicated test organisation on PROD | No, as long as PROD is multi-tenant and only testers are members | Yes, exactly | Shares the 500 MB database with real users; every write needs the owner's go; test queries enter the retrieval log and monitor counts; the eval endpoint would have to be opened on PROD | Smoke pack only, 10 to 15 documents |
| C. EVAL | No | No: medical corpus, medical settings, old test residue | Pollutes the medical baseline | Do not use |

Recommendation: A for the full pack and every gate run, B for a small smoke pack that the owner asks through the real UI.

Conditions for B:

- Confirm multi-tenant first. In single-tenant mode the knowledge base is shared by all users, and B would be unsafe without access groups.
- Create the organisation with a tester account, never an operator admin's personal workspace.
- Check `RAG_EMBED_TENANT`, so the embedded widget does not point at the test organisation.
- Do not enable the eval endpoint on PROD; ask through the UI.
- Remove the pack afterwards with the admin purge, which also clears the external stores.

The brief says PROD holds 1 document. The repo records "1 document, 0 vectors" for EVAL and nothing for PROD, so which tenant holds that document is not known here.

## 6. How questions enter the golden set

1. **Set and location.** A new set, for example `general-public`, under `eval/golden/private/` (gitignored, Phase 1 D-05). The texts are public, but the set stays private so the test split is not published.
2. **Provenance.** An item counts as `human` only when a person wrote it or approved it. Imported benchmark items and model drafts enter as `review_status: draft` (model drafts as `claude_draft`), with a tag naming the source. A reviewer checks each against our corpus, fills `gold_evidence` with a quote, and approves it. Translated items carry `native_review` and need a native reviewer for zh and it.
3. **Split.** The split is frozen by document group (Phase 5.1.1 D-21): items that share a gold document go to the same side, 70% dev and 30% test by hash, and never move. Two consequences:
   - The en, zh and it editions of one document are different document keys. Link parallel items with `paraphrase_of:<id>` so a triplet cannot straddle dev and test.
   - No-answer items have no gold document and are grouped alone by item id (`split.py:101`). A hold-out refusal should be linked to its answerable sibling the same way.
   With about 60 document groups the split will not be exactly 70/30. Check the per-language and per-type counts on both sides before freezing.
4. **Freeze and pre-registration.** `python -m rag_eval.golden_set bump --set-id` creates version 1 and its manifest hash. Under Phase 4.2 D-37 the composition, gates and run configs are registered and pushed before the first run they govern. After the freeze an item changes only by a version bump, never after seeing a result on it. Every test-split use goes to `eval/decisions/test-split-ledger.jsonl`.
5. **Gate population.** `eval/config/gate-population.json` stays `legacy` until the owner decides. `real` mode needs at least 100 approved real items in the gated split (default `dev`), else the run fails with `real_set_too_small`. With 420 items the pack gives about 290 in dev and 125 in test. The code checks provenance and approval only; it does not check that the documents are a customer's.
6. **Ship check.** Once the mode is `real`, turning a switch on by default needs `rag_eval.ship_check` on two reports over the same frozen manifest. So the first baseline run on this pack should be made with PROD's current configuration.
7. **Production questions later.** Real user questions from the review queue (`promote-db`) join the same domain set as `production` items. Keep the public-source tag so the two populations can be reported apart.

## 7. Owner decisions

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | Where the pack lives | A staging plus a PROD smoke organisation; B PROD organisation only; C EVAL | A plus the smoke pack. It needs `myrag-staging` created now, with PROD's switches and a Voyage key |
| 2 | May reviewed public-document items be the `real` gate population for the general site? | Yes, as `human` items; or report-only until production questions exist | Yes, tagged by source, with the switch to `real` as a separate step after the first baseline. Without it the general site has no gate that counts |
| 3 | Conditional sources | Include DUDE, T²-RAGBench and TAT-DQA after a per-document check; or replace them with our own scans and ISTAT, SSA and EU tables | Include T²-RAGBench; use DUDE only if the spot check is clean, else our own scans |
| 4 | Size | Full pack (130 documents, 420 questions); or a first cut (60 documents, 150 questions, dev-only gate) | Full pack; the first cut cannot fill the test split |
| 5 | Reviewers | Who approves zh items and who approves it items | The owner for zh; a native Italian reviewer has to be named |
| 6 | Smoke pack on PROD | Load 10 to 15 documents into a test organisation, or keep PROD untouched | Load it, after the multi-tenant check, and purge it after the checks |

## 8. Not verified

- The EUR-Lex legal notice page, the challenge portal terms for DUDE and DocVQA, and the UCSF copyright page could not be opened.
- The licence line of the Chinese edition of the Italian Constitution.
- Licence texts for MIRACL, NoMIRACL, MLDR and FRAMES (labels or card metadata only); per-language counts of NoMIRACL.
- Per-document licences inside DUDE and ViDoRe v3; the company-report rights in TAT-DQA and T²-RAGBench.
- Whether pre-2000 Italian Official Journal issues are scans; older SSA editions.
- FAO's CC BY 4.0 start date (snippet only); Italian editions at WIPO, FAO, ILO and UNESCO.
- The chunk and page estimates in section 4.1.
- PROD's live deployment mode, and which PROD tenant holds the single document.
