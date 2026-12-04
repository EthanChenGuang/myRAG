# Phase 10 legal corpus record (plan 10-02)

No corpus text is in this file. Identifiers of public acts appear only in the licence and Tier A tables. The corpus, its side files, the work files and the split live under `eval/golden/private/legal/corpus/` (git-ignored).

## Owner answers this plan rests on (copied from `README.md`)

decision 3: (a) [decided 2026-11-28]
decision 4: leave out [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator]
decision 6: planner's list reviewed by the owner [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator]
decision 38: (a) [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator]

Registration proof (rule V-12): `phase10_checks.py pushed` ok, 2026-12-04. Register (plan 10-08): `licence register recorded` and `public identifier lists recorded` present; rows R-01, R-02, R-03 read `admitted` (`phase10_checks.py register R-01 R-02 R-03` ok).

## Licences (task 1)

Wording read on each source's own page with a headless browser on 2026-12-04 and saved with URL and date in `eval/golden/private/legal/corpus/licences.md`. The wording matches the register rows; no change since plan 10-08.

| Source | Register row | Licence | Attribution line | Automated access allowed | Evidence URL | Date |
|---|---|---|---|---|---|---|
| Normattiva open data (IPZS) | R-01 | CC BY 4.0 from 1 January 2026 (original, point-in-time and multi-version data); reproduction with source and "non autentico e gratuito" | Fonte: Normattiva (www.normattiva.it), Istituto Poligrafico e Zecca dello Stato. Licenza CC BY 4.0. Testi privi di carattere di ufficialità e gratuiti. Estrazione del 2026-12-04. | yes (documented open-data API, no key, no registration; no term forbids automated access) | https://dati.normattiva.it/Dati-disponibili, https://dati.normattiva.it/note-legali | 2026-12-04 |
| EUR-Lex, Italian versions (Publications Office) | R-02 | reuse for commercial or non-commercial purposes (Decision 2011/833/EU); consolidated texts CC BY 4.0; metadata CC0 1.0 | © Unione europea, https://eur-lex.europa.eu, 1998–2026. Testi consolidati: CC BY 4.0, convertiti in Markdown senza note editoriali. | yes (anonymous Cellar REST and SPARQL routes; no term forbids automated access) | https://eur-lex.europa.eu/content/legal-notice/legal-notice.html | 2026-12-04 |
| Corte costituzionale open data | R-03 | CC BY-SA 3.0 "per il libero riuso" | Fonte: Corte costituzionale, dati.cortecostituzionale.it, licenza CC BY-SA 3.0. | yes (published dump files; no term forbids automated access) | https://dati.cortecostituzionale.it/, https://dati.cortecostituzionale.it/Scarica_i_dati/Scarica_i_dati | 2026-12-04 |

Access probe (one request, then five at 1.0 s spacing, generic User-Agent, no e-mail address, no registration):

- Normattiva: `ricerca/avanzata`, `atto/dettaglio-atto-urn`, `collections/collection-predefinite` and `tipologiche/*` answered HTTP 200 with no key. The asynchronous export (`ricerca-asincrona/nuova-ricerca`) accepted requests without an e-mail address (HTTP 202, token) but each of three attempts ended with `stato 4` ("Ricerca non riuscita"), so user-made collections are not used; the pre-built collections (`collection-preconfezionata`, no e-mail) are the route. One connection was reset in the agent proxy's tunnel (not a refusal by the source); retried once. No HTTP 429, 529 or firewall answer.
- EUR-Lex: six `GET https://publications.europa.eu/resource/celex/<CELEX>` with `Accept-Language: it` answered HTTP 303 to the Cellar file; the SPARQL endpoint answered HTTP 200. No key.
- Corte costituzionale: two HEAD requests on the 2001-to-today dump files answered HTTP 200 (56.8 MB JSON, 57.6 MB XML; Last-Modified 2026-12-03).
- No request went to Cassazione, administrative-court or Gazzetta Ufficiale hosts (decisions 3 (a) and 4 "leave out"; D-29).

licences confirmed

## Selection and download (task 2)

Selection is reproducible from `select.py` (seed 20261128) and two data files next to it (`tier_a.json`, `tier_c_fixed.json`); the public identifier list is `public-ids.json` from `ops/orchestrator-briefs` (SHA-256 equal to the register line, every list at its expected size: `phase10_checks.py sha` and `public-ids` ok).

Route change found by the probe (deviation, recorded): Normattiva's per-act lookup returns one article per call and its user-made export ends with `stato 4` without an e-mail address, so the national texts come from the pre-built collections (no e-mail, ranged download of the file the API redirects to): Codici (in force and multi-version), Decreti Legislativi, DL e leggi di conversione and Regolamenti governativi (in force). The Constitution, which is in no collection, was taken article by article (139 requests). Tier B is therefore drawn from these collections, and Tier B and Tier D are drawn in a seeded order of 390 from which conversion keeps the first 300 that pass the screen. Tier B's laws are conversion and other laws of the "DL e leggi di conversione" collection (ratification laws excluded); that collection has no separate decree-law files, so decree-laws are reached only through their conversion laws.

Tier A list (planner's list under decision 6, shown to the orchestrator on 2026-12-04 at about 00:50Z and again at about 01:00Z with the three changes below; no change was asked). `R` = on the never-TRAIN reserve list.

| id | act | key | source | reserve |
|---|---|---|---|---|
| A01 | Costituzione | `urn:nir:stato:costituzione:1947-12-27` | per-article lookup | R |
| A02 | Codice civile (annex 2) | `urn:nir:stato:regio.decreto:1942-03-16;262:2` | Codici | R |
| A03 | Codice penale (annex 1) | `urn:nir:stato:regio.decreto:1930-10-19;1398:1` | Codici | R |
| A04 | Codice di procedura civile (annex 1) | `urn:nir:stato:regio.decreto:1940-10-28;1443:1` | Codici | R |
| A05 | Codice di procedura penale | `urn:nir:stato:decreto.del.presidente.della.repubblica:1988-09-22;447` | Codici | R |
| A06 | D.lgs. 42/2004, beni culturali | `urn:nir:stato:decreto.legislativo:2004-01-22;42` | Codici | |
| A07 | D.lgs. 267/2000, enti locali | `urn:nir:stato:decreto.legislativo:2000-08-18;267` | Decreti Legislativi | |
| A08 | D.lgs. 165/2001, pubblico impiego | `urn:nir:stato:decreto.legislativo:2001-03-30;165` | Decreti Legislativi | R |
| A09 | D.lgs. 196/2003, dati personali | `urn:nir:stato:decreto.legislativo:2003-06-30;196` | Codici | R |
| A10 | D.lgs. 206/2005, consumo | `urn:nir:stato:decreto.legislativo:2005-09-06;206` | Codici | |
| A11 | D.lgs. 152/2006, ambiente | `urn:nir:stato:decreto.legislativo:2006-04-03;152` | Codici | |
| A12 | D.lgs. 81/2008, sicurezza sul lavoro | `urn:nir:stato:decreto.legislativo:2008-04-09;81` | Decreti Legislativi | |
| A13 | D.lgs. 104/2010, processo amministrativo | `urn:nir:stato:decreto.legislativo:2010-07-02;104` | Codici | |
| A14 | D.lgs. 14/2019, crisi d'impresa | `urn:nir:stato:decreto.legislativo:2019-01-12;14` | Codici | |
| A15 | D.lgs. 36/2023, contratti pubblici | `urn:nir:stato:decreto.legislativo:2023-03-31;36` | Codici | R |
| A16 | D.lgs. 546/1992, processo tributario | `urn:nir:stato:decreto.legislativo:1992-12-31;546` | Codici | |
| A17 | D.lgs. 285/1992, codice della strada | `urn:nir:stato:decreto.legislativo:1992-04-30;285` | Codici | |

Changed against the first list because no route without an e-mail serves them: L. 241/1990 (A06), DPR 633/1972 (A16) and DPR 600/1973 (A17). Tier C: 20 fixed EU acts that Tier A acts implement (pairs to A05, A09, A10, A11, A12, A14, A15; directive 2006/112/EC has no Tier A partner after the A16 change) and 40 random acts drawn from 11,429 in-force regulations and directives of 2000 to 2025 (SPARQL population) that are on no public list (the reserve names normalised to CELEX included), stratified by directory chapter, saved as `work/tier-c-random.json`. Tier C texts: the latest consolidated version dated on or before 2026-12-04 where one exists (24 acts), otherwise the act as published (36 acts, 7 of them after the consolidated file answered HTTP 404).

Requests (`work/state.json`, complete): 417 logged between 00:52Z and 01:31Z (342 to `api.normattiva.it`, 74 to `publications.europa.eu`, 1 to `dati.cortecostituzionale.it`); results 200 (200), 206 (171), 302 (8), 404 (14: 7 consolidated EU files, 7 retried requests on the same files), 24 transfer errors retried (connection reset or incomplete range; 64 ranges ended early and were resumed from the byte they reached). No HTTP 429, no 529 and no firewall refusal. The first 19 Constitution lookups belong to a run that was stopped to reorder the jobs and are not in the log (the files are). Sizes: Codici multi-version 1,228,808,866 bytes, Codici in force 10.7 MB, Decreti Legislativi 69.5 MB, DL e leggi di conversione 59.8 MB, Regolamenti governativi 29.1 MB, court dump 2001 to today 56.8 MB, 60 EU files.

Tier A-hist: the versions in force on 2016-01-01 and 2021-01-01 of each Tier A code in the multi-version collection, validity dates from the collection's version sequence. Obtained: 22 versions of 11 acts (A02 to A06, A09 to A11, A13, A16, A17). Not obtained: A14 and A15 (no version in force on either date: the codes are of 2019 and 2023), A01 (not in a collection) and A07, A08, A12 (in-force collection only). The tier is reduced from 30 acts and 60 versions to 11 acts and 22 versions; no other source was used.

## Conversion, screen and split (task 3)

`convert.py` writes one Markdown file per version (one heading level per structural level, the heading line as the source writes it, body text unchanged; editorial notes, update blocks and the `(( ))` markers of inserted words removed before hashing) and one side JSON per document with `doc_key` (URN:NIR with the annex number, CELEX of the base act, or ECLI), `doc_key_alias` (ELI), short citation forms, validity per version and the unit list with both spellings of each article address. XML is parsed with entities, DTDs and external references refused.

Personal-data screen (CORPUS.md step 6: tax codes, a date of birth next to a name, health or criminal-record terms next to a name), Tier B and Tier D: 0 documents matched, 0 dropped. Skipped files by reason: none (all 17 + 300 + 60 + 300 documents converted; no version identical to the one before it, 0 dropped by hash).

never-TRAIN groups: 29
- by tier: A 11, C 18 (B 0, D 0)
- by set (a group can be on more than one): multieurlex 19 (A 4, C 15), eurlex-sum 11 (A 3, C 8), reserve 14 (A 8, C 6)
- marks taken from a list 20, carried across an implementing pair 24

G5-7: PASS

Split shares by groups: TRAIN 58.1%, DEV 21.7%, TEST 20.2% (393, 147, 137 of 677). By tokens: TRAIN 38.1%, DEV 33.1%, TEST 28.9%. The token shares are more than 5 points from 60/20/20 because the reserved codes (the Constitution, the four codes, D.lgs. 165/2001, 196/2003 and 36/2023) and the acts paired with listed EU acts are never TRAIN, and they are the largest groups; the group shares are within 2 points.

| tier | TRAIN | DEV | TEST |
|---|---|---|---|
| A (groups) | 6 | 6 | 5 |
| B | 181 | 60 | 59 |
| C | 26 | 21 | 13 |
| D | 180 | 60 | 60 |

Inside Tier C, TRAIN and DEV/TEST differ by period: the listed EU acts are concentrated in the public sets' years, so the median year is 2020 in TRAIN against 2012 in DEV and 2016 in TEST.

Tier A groups in TRAIN outside the public lists: 6
- A17 D.lgs. 285/1992: 710,449 tokens (3 versions)
- A12 D.lgs. 81/2008: 276,769 tokens
- A06 D.lgs. 42/2004: 226,230 tokens (3 versions)

random Tier C acts in the manifest: 40 of 40

## Measured corpus (task 4)

corpus tokens: 15,663,685 (cl100k_base), research estimate about 14.8 M (+6%); below the 20 M stop of D-12.

| tier | groups | files | tokens |
|---|---|---|---|
| A | 17 | 17 | 3,691,259 |
| A-hist | (same groups) | 22 | 4,345,193 |
| B | 300 | 300 | 3,166,511 |
| C | 60 | 60 | 1,184,204 |
| D | 300 | 300 | 3,276,518 |
| total | 677 | 699 | 15,663,685 |

Tokens by tier and split: A (with A-hist) TRAIN 1,636,173, DEV 3,591,621, TEST 2,808,658; B 2,108,264 / 428,919 / 629,328; C 316,980 / 454,351 / 412,873; D 1,904,158 / 704,038 / 668,322.

Unit length (article, or a section of a decision; 33,327 units): median 174 tokens, p90 786, p99 5,594, share above 768 tokens 10.3%.

### Database size

Method: the default legal profile `contract_legal@1` (clause chunker, at most 768 tokens, no overlap, minimum 32) cuts every unit into ceil(tokens / 768) chunks, units under 32 tokens joining the next; storage per the medical dry run (`eval-medical/DRY-RUN.md` section 3): 14.5 KB per `vector(1536)` row, 1.37 KB plus 3.3 times the content per chunk row, 6.5 KB plus 0.28 KB per chunk for each extra `halfvec(1024)` profile, 45 MB fixed, +20% update bloat. About ±25%.

| | estimate |
|---|---|
| chunks (default profile) | about 44,000 (A 11,634; A-hist 16,536; B 8,422; C 2,759; D 4,695), mean 352 tokens |
| baseline `openai-3-small-1536` | 0.87 GB (1.05 GB with bloat) |
| each extra 1024-dimension halfvec profile | 0.28 GB |
| baseline + three extra profiles | 2.07 GB |
| baseline + three extra profiles + one alternative chunk set | 3.07 GB |
| Supabase Pro included disk | 8 GB |

The corpus fits the 8 GB disk with every planned arm (research estimate 2.6 to 3.2 GB for the largest case).

## Licences and attribution kept with the corpus

- Normattiva: Fonte: Normattiva (www.normattiva.it), Istituto Poligrafico e Zecca dello Stato. Licenza CC BY 4.0. Testi privi di carattere di ufficialità e gratuiti. Estrazione del 2026-12-04. (Tier A, A-hist, B)
- EUR-Lex: © Unione europea, https://eur-lex.europa.eu, 1998–2026; consolidated texts CC BY 4.0, converted to Markdown without editorial notes. (Tier C)
- Corte costituzionale: dati.cortecostituzionale.it, CC BY-SA 3.0; the corpus is private and not redistributed. Tier D text stays out of fine-tuning pairs unless the owner decides otherwise (decision B-5). (Tier D)

Public files: the scripts, the two data files and `manifest-public.csv` (the manifest without the `split` column) are on `ops/orchestrator-briefs` under `eval-legal/`. The full manifest, the marks and the split stay in `eval/golden/private/legal/corpus/` (bucket copy in plan 10-05).

G5-8: PASS

corpus recorded
