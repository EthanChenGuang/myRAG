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
