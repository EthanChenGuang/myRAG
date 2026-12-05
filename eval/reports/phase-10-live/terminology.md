# Phase 10 legal terminology record (plan 10-09, build part)

No thesaurus text, export content, dictionary row or corpus text is in this file. Source files and build files live under `eval/golden/private/legal/terminology/` (git-ignored) and the private bucket `eval-artifacts` of the legal project; this file holds only counts, hashes and record lines.

## Owner answers this plan rests on (copied from `README.md`)

decision 34: (b) [owner 2026-12-05 about 22:00Z in the orchestrator session, words "no export", relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) to the plan 10-09 continuation run; replaces (a) of 2026-11-30 10:31Z: no IATE export, the dictionary is built from EuroVoc and the lawyer's abbreviation table only]
decision 35: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 36: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]

`phase10_checks.py decisions '34=a|b' '35=a|b' 36=a`: ok, 2026-12-04; again after decision 34 changed to (b), with `decisions 34=b`: ok, 2026-12-05T22:01Z.

## Registration (rule V-12)

Gates commit: `b4d3d73c4554a94526d927aaa7a81cadc18c604b` (last commit of `10-GATES.md` and `configs/`, 2026-12-04T03:09:37Z), on the remote branch before any source file was opened. `phase10_checks.py pushed`: ok, 2026-12-04T13:19Z.

registered before run

Register (plan 10-08), checked before each file was opened (D-23): row R-06 (EuroVoc 4.24) reads `admitted` (`phase10_checks.py register R-06` ok); row R-07 (IATE download file) reads `admitted` (`phase10_checks.py register R-07` ok).

## Files taken

EuroVoc (row R-06): EuroVoc 4.24, Cellar dataset `http://publications.europa.eu/resource/dataset/eurovoc/20260708-0` (version info `4.24`, issued 2026-07-08), expression `expression/eurovoc/20260708-0`, distribution `distribution/eurovoc/20260708-0/zip/skos_core` (SKOS core concepts, one RDF file in a zip), item `cellar/1d2b5de9-7b74-11f1-bf5e-01aa75ed71a1.0001.04/DOC_1`. Taken 2026-12-04T13:22:32Z by anonymous HTTPS from the Publications Office host, sequential, generic User-Agent, no login; 8,769,552 bytes.
EuroVoc file sha256: 26288b340e5f885dc37527691960455497084276144d6814e82642d47dd82057

IATE (row R-07): at the first run (2026-12-04) decision 34 read (a) and the private bucket `eval-artifacts` held no object under `terminology/` at 2026-12-04T13:19:58Z. The owner then answered `no export` (relayed by the orchestrator, owner's words typed 2026-12-05 about 22:00Z), so decision 34 reads (b) in `README.md` and the IATE file is not taken. No request went to the IATE website or its search interface, nor to TESEO.
IATE: not used (owner decision 34)

Continuation run (2026-12-05, fresh container): the private copy of the EuroVoc file did not survive the first session's container, so the same Cellar item was taken again at 2026-12-05T22:00:04Z by the same anonymous route (8,769,552 bytes); its SHA-256 equals the recorded line above. Register row R-06 re-checked `admitted` before the file was opened (`phase10_checks.py register R-06` ok, 2026-12-05T22:01Z).

sources recorded
