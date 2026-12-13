# Phase 11 (Finance): terminology build (plan 11-15)

Record of plan 11-15 (rules G8-1 to G8-9, G5-2, G5-13, V-1 to V-16). Counts, hashes, decisions, prices and readings only: no source, term, definition, draft, verdict or question text. Sources, anchors, drafts, verdicts and build files stay under `eval/golden/private/finance/terminology/` (git-ignored) and in the private bucket under `terminology/11-15/`. Branch `exec/11-15`, started from `main` at d18eb8fd, which already carries `exec/11-25` (fe7d3464), `exec/11-24` and `exec/11-10` (the helper commands of group G8).

gate commit: a2252a33cbf314c5fdaa9a88a89560df6cfe8582
registered before run

## Decisions (rule V-12)

At the start of this run (2026-12-12T15:13Z) decisions 23 to 26 had no answer and the record carried their four waits. The owner answered in the dispatcher session at about 2026-12-12T21:35Z; the waits are taken out and the answers stand here by value. Decision 25 is asked only under 23 (a) and is not recorded.

decision 23: (b) [owner 2026-12-12T21:35Z, said in the dispatcher session, words "11-15 决定 23 选 (b)，其余用默认值", relayed by the orchestrator session_01X342shLsAZx6PYph2vA7hc at 2026-12-12T21:38Z]
decision 24: (a) [owner 2026-12-12T21:35Z, the default of decision 24 by the same words, words "11-15 决定 23 选 (b)，其余用默认值", relayed by the orchestrator session_01X342shLsAZx6PYph2vA7hc at 2026-12-12T21:38Z]
decision 26: (a) [owner 2026-12-12T21:35Z, the default of decision 26 by the same words, words "11-15 决定 23 选 (b)，其余用默认值", relayed by the orchestrator session_01X342shLsAZx6PYph2vA7hc at 2026-12-12T21:38Z]

## Sources (rules G8-1, G5-2)

Register row T-07 read on the day before any file of it is opened: `K register --use serve T-07` ok (2026-12-12T21:40Z). Rows T-03 and T-08 are registered only under decision 23 (a) and were not read.

source 2: not built (owner decision 23 (b))
source 2 reviewed: not used (owner decision 23 (b))
IATE export asked: 2026-12-12T21:43Z

The owner step O-27 (the export, the filter and the bucket folder) was sent to the orchestrator at the same minute. No paid call is made by this plan (rule G8-9, decision 23 (b)); step OS-15-1 does not run.

## First calls (rules V-1, V-9)

Target check before each call: `target ok sha256 prefix aac7c337` (project list saved and read with `K target --projects`), `stop-answers --plan 11-15` ok. Read-only listing of the bucket `eval-artifacts` by a saved read query (not a registered query of the gates) (prefixes `terminology/`, `handoff/`, `finance-corpus/`; names and sizes only): `terminology/` holds no object at 2026-12-12T21:40Z. Rows in `operations-11-15.md`.

## Not done in this run

- (Earlier in this run, now done.) Corpus of plan 11-02 (Task 1 step 1, rule G5-13): not restored then; restored 2026-12-13, see "Corpus restored". The bucket holds it (`finance-corpus/2026-12-05/carry/corpus-carry.tar.gz`, `SHA256SUMS`; also the owner's archive `handoff/1117-inputs.tar.part00`), but this session has no read path to bucket objects: the Management API reads names only, and the session does not fetch a service-role key. `md-tables` and the TRAIN lines of rule G8-5 wait for it.
- (Earlier in this run, now done.) `sources recorded` was held back until the IATE line and the TRAIN lines stood.

## Task 2 (step OS-15-1)

Not run: the line `source 2: not built (owner decision 23 (b))` stands before the step; `K owner-started --record terminology.md OS-15-1` accepts the not-run reading. No preflight, no request, no usage file, no spend.

## Task 3, step 1 (IATE, rule G8-1)

Listing of the bucket prefix `terminology/` at 2026-12-12T21:43Z (target check, read only, logged): no object. No reply `export uploaded` or `no export` yet, and 48 hours after `IATE export asked` is 2026-12-14T21:43Z.

owner reply (O-27): export uploaded [owner 2026-12-13, typed in this session, words "export uploaded，是 zip 文件"; signed download URL given by the owner in this session, used once in process, never written]

The owner made the request on the Download IATE page (the page of register row T-07, not the search interface) with: format TBX; languages en and it; domains ECONOMICS, FINANCE, BUSINESS AND COMPETITION (with subdomains); term type term; reliability 3 and 4 stars; evaluation preferred, admitted, not specified. Listing of `terminology/` at 2026-12-13T16:45Z (read only, logged): one zip object. Download at 2026-12-13T16:46Z with the owner's signed URL (logged): HTTP 200, one TBX member, no path outside the folder, no DOCTYPE or ENTITY.

IATE: file sha256: 11c19b38ff1915d08b27e461867a2fa156a07effafc412a85c47a738c29d36f1
IATE closed: 2026-12-13T16:46Z
licence conditions kept: IATE credit line "Download IATE, European Union, 2026" kept in this record and with every copy of the build files; the note cell carries no free text (rule G8-4)

File as read (counts only): 42,816 entries (`conceptEntry`); 12,223 marked `isPrimary` yes; lifecycle historical 281, proposed 133, abandoned 16; every term of type `fullForm`; `reliabilityCode` 9 or 10 only (IATE's TBX codes for 3 and 4 stars); language sections en 41,819, it 26,453.

Open before the build (orchestrator and owner asked 2026-12-13): rule G8-3 (2) keeps entries by the subject codes 24, 16 and 40, "compared with the file taken". This file carries subject names, not codes: no two-digit code stands in any `subjectField`. Read as registered, that gives `G8-3 domains found: 0 of 3` and `source 1: no set kept`. The file was already limited to those three domains by the download page's own filter. Upper-case top-level names FINANCE, ECONOMICS or BUSINESS AND COMPETITION stand in 17,770 entries (2,710 primary); the other entries name only a subdomain. The session does not choose between the registered reading and an amendment; no domain line is written yet.

owner amendment G8-3 (2) domain reading: (i) [owner 2026-12-13, typed in this session, words "领域选(i)"; the session put three readings: the registered one, (i) the download page's own domain filter, (ii) the upper-case top-level names in the file]
G8-3 domains: by the download filter of the export (owner reading (i), 2026-12-13); codes in the file: 0 of 3
IATE TBX member sha256: 06903202cb08fe35bf12555348a8c70bbcd0d4df61c33c40414aa3dd0ab2c970

## Build (Task 3 step 2, rules G8-2 to G8-5)

`terms_build.py iate --domains-by-export-filter`, then `assemble` (TRAIN documents only, per-file assertion; the IATE file names no Chinese, so Chinese TRAIN documents were not opened). Lines printed by the script's assertions:

TRAIN documents read en: 38
TRAIN documents read it: 35
documents outside TRAIN read: 0
golden or result files read: 0
TRAIN frequency table sha256: 4a0371a7cfc280d3cbb338d73edfc2f839cb700640538fdb3f4178c7a89059cf

Count table, source 1 (IATE), one row per rule of G8-3:

| Rule | Count |
|---|---|
| IATE entries in the file | 42816 |
| G8-3 (2) dropped: lifecycle historical, proposed or abandoned | 430 |
| G8-3 (2) dropped: not a primary entry | 30463 |
| G8-3 (2) dropped: term type other than Term | 0 |
| G8-3 (2) dropped: reliability below 3 stars | 0 |
| G8-3 (2) dropped: deprecated or obsolete term | 0 |
| G8-3 (2) dropped: no it and en term after the filter | 3983 |
| G8-3 (2) entries kept | 7940 |
| G8-3 (1) shape dropped | 1520 |
| G8-3 (4) occurrence dropped | 15813 |
| G8-3 (4) set dropped: no English term | 5718 |
| G8-3 (4) set dropped: no term at 3 or more | 459 |
| G8-3 (4) set dropped: one language only | 74 |
| G8-3 (5) general-language guard dropped | 595 |
| G8-3 (6) homonym set dropped (s1) | 70 |
| G8-3 (6) homonym terms removed (s1) | 45 |
| G8-3 (6) set dropped after homonyms (s1) | 31 |
| G8-3 (7) chain sets dropped (s1) | 0 |
| G8-3 (8) collapse dropped | 63 |
| G8-3 (8) set dropped: no variant | 794 |
| entries or anchors in | 7940 |
| sets kept | 794 |
| terms kept after G8-3 (1) (4) (5) | 4762 |

source 1: one build file. Source 2 is not built (owner decision 23 (b)), so no `s2-drafted.csv` and no `union.csv`.

## Composition and what each arm can move (Task 3 step 3, rule G8-7 (1))

Lines exactly as `K terms --stage build` prints them from the hashed files:

build file sha256: s1-iate.csv afc3bc47ec80929a9af2e5995e79d80dcd9664aaf03d41f051ff070b8a66ecf4
sets s1: 794
terms s1 zh: 0
terms s1 en: 967
terms s1 it: 963
sets s1 with zh-en: 0
sets s1 with zh-it: 0
sets s1 with en-it: 794
sets s1 with two zh terms: 0
sets s1 with two en terms: 143
sets s1 with two it terms: 146
qualifying forms s1 zh: 0
qualifying forms s1 en: 871
qualifying forms s1 it: 858
expansion s1 zh->zh: cannot act (no set with two terms of the language)
dense s1 zh->zh: cannot act (every canonical is English)
dictionary s1 zh->zh: cannot act (no set with a qualifying form in both languages)
dense s1 it->it: cannot act (every canonical is English)
expansion s1 zh->en: cannot act (no set with terms in both languages)
dictionary s1 zh->en: cannot act (no set with a qualifying form in both languages)
expansion s1 zh->it: cannot act (no set with terms in both languages)
dense s1 zh->it: cannot act (every canonical is English)
dictionary s1 zh->it: cannot act (no set with a qualifying form in both languages)
expansion s1 en->zh: cannot act (no set with terms in both languages)
dense s1 en->zh: cannot act (every canonical is English)
dictionary s1 en->zh: cannot act (no set with a qualifying form in both languages)
dense s1 en->it: cannot act (every canonical is English)
expansion s1 it->zh: cannot act (no set with terms in both languages)
dense s1 it->zh: cannot act (every canonical is English)
dictionary s1 it->zh: cannot act (no set with a qualifying form in both languages)
Chinese: no admitted source (rows T-01 and T-04); no build holds a Chinese term
source 1 reviewed: importable (source marks only)
terminology review: official entries by source marks only; no human review

build recorded

sources recorded

## Corpus restored (Task 1 step 1, rule G5-13)

From the owner's archive `handoff/1117-inputs.tar.part00` (signed URL given by the owner in this session 2026-12-13, used once in process, never written; download logged). Only `finance-corpus/2026-12-05/SHA256SUMS`, `finance-corpus/2026-12-05/carry/corpus-carry.tar.gz` and `site/organisations.json` (from the plan 11-04 archive inside it) were taken out. The golden DEV file and the plan 11-07 results in the same archive were not extracted or read, and the downloaded archive was deleted (rule G8-5). `corpus-carry.tar.gz` sha256 12ba5ccd... and `SHA256SUMS` sha256 7a2e6085... equal `corpus-upload.md`; `manifest.csv` sha256 equals `manifest sha256` of `corpus.md` (84d0b780...); `K md-tables` ok (tables kept: 5976; tables without a header row: 0; files: 212). TRAIN documents in the manifest: en 38, it 35, zh 50.

Scripts on `ops/orchestrator-briefs` at fa0bf614: `terms_build.py iate` reads IATE's TBX `reliabilityCode` 9 and 10 as three and four stars (encoding only) and takes `--domains-by-export-filter` for the owner's reading (i).

## Not made: bucket copies (rule V-9)

The plan copies `$T/src/`, `$T/build/` and the call log to the bucket under `terminology/11-15/`. These are writes to the finance project; the orchestrator's brief of 2026-12-12 forbids hosted writes, so none is made. The files stay under the private directory of this session's container.

## Task 3 step 4 (operator sign-in)

The dry run needs the operator account signed in. The plan's route resets its password through the Auth admin interface, which needs the service-role key; the orchestrator ruled on 2026-12-12 that the key is never used and that no Auth reset and no call to rag-fin is made without the owner's explicit words. No sign-in was asked or made.

Asked through the orchestrator (task 3 step 4) and in this session at 2026-12-13T16:5xZ with three routes, none using the service-role key: (a) the owner resets the operator password in the SQL editor and sets it as a session variable; (b) the owner runs the dry run locally; (c) `no sign-in`. The session recommended (c).

operator sign-in (11-15): no sign-in [owner 2026-12-13, said in the dispatcher session, words "所有的都按你的推荐来" and "通知子任务，所有的按你的推荐来做。", relayed by the orchestrator session_01X342shLsAZx6PYph2vA7hc at 2026-12-13T17:48Z as route (c) `no sign-in`]
dry run: not run (owner's reply no sign-in)

No call was made to the deployment and no Auth admin call was made. Plan 11-16 makes a dry run before each import in any case (rule G8-8).

## Close (task 3 step 7)

terminology candidate status: DEV only (owner decision 26 (a))

Bucket copies under `terminology/11-15/`: not made (orchestrator 2026-12-12 and 2026-12-13: no hosted writes). The build files stay in this session's private directory; they can be rebuilt from the bucket's IATE zip (sha256 11c19b38...), the restored corpus and `terms_build.py` at fa0bf614 (`iate --domains-by-export-filter`, `assemble --export-date 2026-12-13`), and plan 11-16 imports only files with the hash `afc3bc47...` of `s1-iate.csv`.

terminology build recorded
