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

## Build (task 2, 2026-12-05)

Script: `build_terms.py` (standard library; ElementTree with no DTD or external entity loading; run with `python3 -I`), in the session's scratch directory. Inputs: the EuroVoc file recorded above (sha256 `26288b34…dd82057`), the private manifest of plan 10-02 (from the corpus archive `legal-corpus/2026-12-04`, checksums OK), the Italian `lexical` stopwords of `config/rag/language-packs.json`. Sources used: source 1 (EuroVoc 4.24). Not used: source 2 (IATE, owner decision 34 (b)); source 3 (the lawyer's abbreviation table) does not exist yet: it is written in plan 10-22. Two runs gave byte-identical files.

G6-5 codes found: 20 of 20

Code comparison saved as `build/g65-codes.json` (found 20, no code missing). Stratum of a concept: the first registered code, in the order of rule G6-5, among the microthesauri it belongs to.

TRAIN documents read: 401
documents outside TRAIN read: 0
golden or result files read: 0

(The three lines above are printed by the script's per-file assertions: every opened path must be a manifest row with `split` = `train` and outside the golden directory.)

### Counts per rule, source 1 (EuroVoc)

| Rule | Count |
|---|---|
| G6-3 (2) shape: terms dropped | 52 |
| concepts in the registered microthesauri with an Italian preferred label | 1172 |
| Italian labels of those concepts | 3069 |
| G6-2 / G6-3 (2) abbreviation candidates (not in any import file) | 38 |
| G6-3 (3) occurrence: sets kept | 262 |
| G6-3 (3) occurrence: sets dropped (fewer than two members, or no member with TRAIN df >= 3) | 910 |
| G6-3 (4) canonical changed from the preferred label to a more frequent member | 124 |
| G6-3 (5) general-language guard: single-word variants dropped | 2 |
| G6-3 (5) sets dropped (one member left) | 0 |
| G6-3 (6) homonyms: terms removed from all their sets | 5 |
| G6-3 (6) sets dropped (one member left) | 3 |
| G6-3 (7) chains: canonicals found as a variant of another set | 0 |
| G6-3 (8) caps: variants dropped above 16 per set | 0 |
| G6-3 (8) caps: sets dropped above 5,000 | 0 |
| source 1 sets written | 259 |
| union: homonym terms removed across sources | 0 |

Source 2 (IATE): not built (owner decision 34). The union holds the same 259 sets as source 1 (no cross-source homonym); the dense-arm union is the union, since no row is flagged `workaround` (that flag comes only from the reviewer's table, plan 10-22).

### Entries per kind and mode

| File | kind | mode | Entries |
|---|---|---|---|
| s1-eurovoc.csv | synonym | one_way | 259 |
| union.csv | synonym | one_way | 259 |
| union-dense.csv | synonym | one_way | 259 |
| s3-abbreviation-candidates.csv (reviewer's list, not for import) | abbreviation (proposed) | equivalent (proposed) | 38 |

### Sets per stratum (EuroVoc microthesaurus)

| Code | Sets |
|---|---|
| 1206 | 10 |
| 1211 | 22 |
| 1216 | 26 |
| 1221 | 16 |
| 1226 | 18 |
| 1231 | 14 |
| 1236 | 18 |
| 0421 | 9 |
| 0426 | 6 |
| 0431 | 19 |
| 0436 | 28 |
| 1011 | 13 |
| 2436 | 5 |
| 2446 | 13 |
| 2811 | 2 |
| 2836 | 6 |
| 4006 | 13 |
| 4016 | 7 |
| 4031 | 4 |
| 4426 | 10 |

### File hashes

| File (under `eval/golden/private/legal/terminology/build/`) | SHA-256 |
|---|---|
| s1-eurovoc.csv | `50e1f614c93776b08623255c24fca90162d62da08241ddc2e3c9a8ff6c809868` |
| union.csv | `50e1f614c93776b08623255c24fca90162d62da08241ddc2e3c9a8ff6c809868` |
| union-dense.csv | `50e1f614c93776b08623255c24fca90162d62da08241ddc2e3c9a8ff6c809868` |
| s3-abbreviation-candidates.csv | `9dbea0ac35193680442116787f7c8e7802b7946de1ab2f2a67136bded335a683` |
| train-df.json | `47e43b6f4eca46a0121a3450a2b4f65fda87f83a3919967043b36349ec2169c2` |
| g65-codes.json | `724a28438d24213bee28f808f4bfe8593452047cca657b7cf93af923c9e1e0a3` |

build file sha256: s1-eurovoc.csv 50e1f614c93776b08623255c24fca90162d62da08241ddc2e3c9a8ff6c809868
build strata sha256: aa638ba9a2bc17ff3192736391ed06931f6ac511dfd12491a88b9c4205803831
TRAIN frequency table sha256: 47e43b6f4eca46a0121a3450a2b4f65fda87f83a3919967043b36349ec2169c2

Build script committed on `exec/10-09` as `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/tools/build_terms.py` (code only; no corpus text or term list), at the orchestrator's request, so plan 10-22 or an upload session can rebuild the same files.
build script sha256: 842332e6fea31d8aee5ef502d4b7a7170862effcd9a6a0224066e9e2b57c0d82

Private bucket copy: not made in this run. The plan stores the source files, `build/`, `build-before-review/` and `build_terms.py` under `terminology/` in `eval-artifacts`; this run's brief allows the legal project read-only, so the upload waits for the orchestrator's go (asked 2026-12-05T22:05Z; the orchestrator answered `no upload for now`, queued 2026-12-05T22:02Z, while it asks the owner; a later session uploads if the owner allows). The build is deterministic from the two pinned inputs.

build recorded
