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

- Corpus of plan 11-02 (Task 1 step 1, rule G5-13): not restored. The bucket holds it (`finance-corpus/2026-12-05/carry/corpus-carry.tar.gz`, `SHA256SUMS`; also the owner's archive `handoff/1117-inputs.tar.part00`), but this session has no read path to bucket objects: the Management API reads names only, and the session does not fetch a service-role key. `md-tables` and the TRAIN lines of rule G8-5 wait for it.
- `sources recorded` is not written: the IATE line of rule G8-1 is open until task 3 step 1, and the corpus is not restored.

## Task 2 (step OS-15-1)

Not run: the line `source 2: not built (owner decision 23 (b))` stands before the step; `K owner-started --record terminology.md OS-15-1` accepts the not-run reading. No preflight, no request, no usage file, no spend.

## Task 3, step 1 (IATE, rule G8-1)

Listing of the bucket prefix `terminology/` at 2026-12-12T21:43Z (target check, read only, logged): no object. No reply `export uploaded` or `no export` yet, and 48 hours after `IATE export asked` is 2026-12-14T21:43Z.

owner reply (O-27): export uploaded [owner 2026-12-13, typed in this session, words "export uploaded，是 zip 文件"; signed download URL given by the owner in this session, used once in process, never written]

The owner made the request on the Download IATE page (the page of register row T-07, not the search interface) with: format TBX; languages en and it; domains ECONOMICS, FINANCE, BUSINESS AND COMPETITION (with subdomains); term type term; reliability 3 and 4 stars; evaluation preferred, admitted, not specified. Listing of `terminology/` at 2026-12-13T16:45Z (read only, logged): one zip object. Download at 2026-12-13T16:46Z with the owner's signed URL (logged): HTTP 200, one TBX member, no path outside the folder, no DOCTYPE or ENTITY.

IATE: file sha256: 11c19b38ff1915d08b27e461867a2fa156a07effafc412a85c47a738c29d36f1
IATE closed: 2026-12-13T16:46Z
licence conditions kept: IATE credit line "Download IATE, European Union, 2026" in the note of every row

File as read (counts only): 42,816 entries (`conceptEntry`); 12,223 marked `isPrimary` yes; lifecycle historical 281, proposed 133, abandoned 16; every term of type `fullForm`; `reliabilityCode` 9 or 10 only (IATE's TBX codes for 3 and 4 stars); language sections en 41,819, it 26,453.

Open before the build (orchestrator and owner asked 2026-12-13): rule G8-3 (2) keeps entries by the subject codes 24, 16 and 40, "compared with the file taken". This file carries subject names, not codes: no two-digit code stands in any `subjectField`. Read as registered, that gives `G8-3 domains found: 0 of 3` and `source 1: no set kept`. The file was already limited to those three domains by the download page's own filter. Upper-case top-level names FINANCE, ECONOMICS or BUSINESS AND COMPETITION stand in 17,770 entries (2,710 primary); the other entries name only a subdomain. The session does not choose between the registered reading and an amendment; no domain line is written yet.
