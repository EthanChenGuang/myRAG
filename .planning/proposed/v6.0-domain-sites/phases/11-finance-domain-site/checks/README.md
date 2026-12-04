# Phase 11 check helper

`phase11_checks.py` is the finance copy of Legal's `phase10_checks.py` (11-CONTEXT A-12), cut to what plans 11-01 to 11-08 call. It is registered with `11-GATES.md` (rule V-4): no plan edits it; a defect is fixed by a new commit before the affected run.

- Call: `python3 -I .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py <command> ...` from anywhere inside the repository. Paths are relative to the repository root unless absolute.
- Read-only, standard library, no network. It reads record files, saved answers, private run files and git.
- Exit 0 with `ok <command>` when every check held; otherwise exit 1 with `FAIL <command>` and one line per failed check on the error stream. A missing file is a failed check, never a pass and never a traceback.
- `--help` lists the commands; `<command> --help` lists its arguments.
- Defaults: `--record` and `--decision-file` default to `eval/reports/phase-11-live/README.md` where a command reads decisions; `--egress-file` to `eval/reports/phase-11-live/egress.md`; `--owner-steps` to `11-OWNER-STEPS.md` of this phase.

Constants that differ from Legal: record directory `eval/reports/phase-11-live`, private directory `eval/golden/private/finance`, plan ids `11-NN`, outcome line `finance scorecard: not built (...)`, stop decision 16, cap decision 4 (`exp1`, `baseline-ingest`, `golden-draft`, `exp2`, `exp3`), egress decision 11, the three forbidden references (production and medical by value, legal by the SHA-256 prefix `aa0159ea`), the id rule `fn1-...`, the public sets of rule G5-6, the registered words of the owner-started steps.

## Commands

### Shared

| Command | Arguments | Reads | Checks | Called by |
|---------|-----------|-------|--------|-----------|
| `pushed` | `[--registered FILE]... [--run-head FILE]...` | git | gates, owner steps, `configs/`, `checks/` and the named files are committed, unchanged and on `origin/<branch>`; a run-head file names a commit that holds the gates (V-4) | 02, 03, 04, 05, 06, 07, 08 |
| `decisions` | `[--record README] [--listed] TOKEN...` | README (or `@record`) | tokens `<n>[/<part>][=<v>\|<v>][@<record>]`; `--listed` only needs the line (V-12) | 01 to 08 |
| `line` | `--record R --label L [--bare \| --equals V \| --one-of V... \| --match RE \| --min N \| --max N] [--allow-open]` | one record | a bare closing line (provenance in square brackets may follow), or the value of `L: <value>` without its bracketed provenance | all |
| `count` | `--file F [--where k=v]... [--equals N \| --min N \| --equals-label R::L \| --all]` | a saved JSON Lines file | matching lines against a registered number, a floor, a record line, or all lines (V-15) | 04, 05 |
| `stop-answers` | `--record R... [--allow-missing] [--plan 11-NN] [--ended 11-NN [--unless-step S] [--unless-label L] [--closed-label L]]` | records | no standing stop; decision 16 answered with its time; phase outcome lines carry `after outcome:`; `--ended` passes a plan the owner ended (V-8) | all |
| `sha` | `--file F --record R --label L` | file, record | the label equals the file's SHA-256 | 02, 05, 06, 07 |
| `jsonl` | `--file F [--min N]` | file | at least N non-empty lines | 05, 06, 07 |
| `items` | `--file F [--min N] [--split S] [--sha-record R --sha-label L] [--count-record R --count-label L]` | golden file, record | count, split, hash and count line | 06, 07 |
| `nofn` | `--record R --label L [--need-expected] [--expect N] [--expect-record R --expect-label L] [--expect-lines F] [--plain]` | record, files | `N of N` beside an independent expected count, never zero (V-15) | 04, 07 |
| `atleast` | `--record R --label L [--min N] [--sum]` | record | a number is at least N | 05 |
| `on-branch` | `--branch B PATH...` | git remote-tracking ref | the paths stand on `origin/B` as last pushed or fetched | 02 to 08 |
| `branch-at` | `--branch B --record R --label L` | git, record | `origin/B` points at the commit the line names | 01, 04 |

### Steps, spend, egress (rules V-5 to V-7, V-10, V-11)

| Command | Arguments | Reads | Checks | Called by |
|---------|-----------|-------|--------|-----------|
| `preflight` | `--step OS-NN-n --record R [--registered F]... [--prices F] [--decisions T...] [--egress ROW... --must-allow ROW...] [--prior STEP... --usage F...]` | git, record, README, price file, owner steps | everything that must hold before a step starts; prints `preflight <step> head=<sha> at=<UTC minute>`; for OS-04-1 also rules GS-6 and GS-7 | 03, 04, 05, 06, 07 |
| `auto-step` | `--record R --preflight-dir D --prices F [--usage F]... STEP...` | record, saved preflight, price file at the starting commit, usage | List 1 step: passed preflight, estimate under $3.00 in the starting commit, `actual` equal to the usage, over-estimate line | 03, 05 |
| `owner-started` | `--record R [--preflight-dir D] [--usage F... --prices F] STEP...` | record, saved preflight, usage | List 2 step: start line, registered word, preflight at or after the owner's minute (before it for OS-04-2), `actual` equal to the usage | 04, 06, 07 |
| `spend` | `--cap-id ID \| --cap USD, --usage F --prices F --record R --label L [--steps S...] [--head F]... [--preflight-dir D] [--need STEP:KIND]... [--allow-none --paid-results F] [--egress-record R]...` | usage file, price file at each starting commit, record, egress register | the spend recomputed from quantities and prices; computed quantities recomputed from the files they name; every vendor row allowed; at most the cap | 03, 05, 06, 07 |
| `egress` | `--record R [--must-allow ROW...] -- ROW...` | record, egress register, README | `egress <row>: allowed` or `not allowed` recomputed from the row and `decision 11 (<row>)` | 03, 05, 06, 07 |
| `owner-go` | `--record R --operations F [--all W-NN] [WRITE...]` | record, operations file | per write run: a report at or before the go, one go, writes after it, or `not made` | 04 |

### Site set-up (group GS)

| Command | Arguments | Reads | Checks | Called by |
|---------|-----------|-------|--------|-----------|
| `target` | `[--ref REF \| --ref-file F] [--record README] [--first] [--projects F] [--operations F]...` | the reference (default `eval/golden/private/finance/site/project-ref.txt`), README, saved project list, operations files | the reference is the recorded finance project and none of the three forbidden ones; with `--projects`: production not listed, finance healthy in `eu-west-1`, nothing unexpected listed; with `--operations`: no plain reference in the file. Never prints the reference | 01, 04, 05, 06, 07 |
| `vercel-state` | `--stage created\|linked\|released --project F --deployments F --record R` | saved connector answers (project, deployment list), record | `created`: previews off, Ignored Build Step, no link, 0 deployments. `linked`: link and production branch, 0 deployments. `released`: every deployment from `finance-site-release` at the deploy commit, one READY production deployment, none before the owner's word. A field the answer lacks is read from `owner confirmed <fact>: <value>` | 01, 04 |
| `env-names` | `--stage 11-01\|11-04 --env F [--decision-file README]` | saved names-only variable list, `configs/site-variables.json` | every registered name on Production (and Preview), secrets Sensitive and not on Development, shown plain values equal the registered ones, no name of the `absent` list | 01, 04 |
| `legal-finished` | `[--decision-file README]` | git remote-tracking refs, README | rule GS-7 (A-02) | 04 |
| `schema-pair` | `--stage applied\|before-push\|after-push [--record site.md] [--request F --response F]` | record, git trees, saved `migrations` answer | `applied`: call counts computed at the schema commit equal the record and the database. `before-push`: the two commits are the same, the pair is committed, and the release branch is an ancestor. `after-push`: `origin/finance-site-release` is the deploy commit | 04 |
| `grants` | `--request F --response F [--record site.md]` | saved `client-executable` answer, the allow-list file at the schema commit, record | every client-executable function is on the allow-list with its `anon` flag; the two count lines | 04 |
| `auth-urls` | `--response F` | saved read of the Auth configuration | Site URL and redirect URLs of rule GS-9 | 04 |
| `sql` | `--name NAME [--tenant KEY] [--user ID] [--owner ID] [--org-r ID --org-l ID --org-e ID]` | nothing | prints the exact text of a registered read query: `embed-bytes`, `org-counts`, `tenant-documents`, `migrations`, `catalog`, `client-executable`, `operator-account`, `site-tenants` | 04, 05, 07 |
| `sql-expect` | `--name NAME --request F --response F [--expect col=v]... [--min col=n]... [--lines col=FILE]... [--equals-label col=LABEL]... [--record R --label L]` | saved request and response | the request holds exactly the registered text; the answer is one row with the expected values | 04, 05, 07 |

### Registers and corpus (group G5)

| Command | Arguments | Reads | Checks | Called by |
|---------|-----------|-------|--------|-----------|
| `register` | `[--file resources.md] [--use eval\|train\|serve] [--verdict admitted] [--count-label L --count-record R --prefix P...] [ROW...]` | a register file | each row's verdict cell for the use starts with the verdict; the row count line | 02, 08 |
| `public-ids` | `--file F [--sha-record R] [--moved-record R] [--count-record R]` | `public-ids.json`, record | shape, least examples per set and part, cross-set rule, hash, moved count, counts per set and part | 02, 08 |
| `overlap` | `--manifest F --public F --overlap F [--record R] [--min-shared-issuers N]` | manifest, lists, marks | never-TRAIN marks recomputed; at least one issuer known to a list | 02 |
| `split-check` | `--manifest F --record R` | manifest, record | one split per group, three splits, shares, strata, no file twice; reading `G5-11` | 02 |
| `pairing` | `--manifest F --record R` | manifest, record | a pair key spans two languages and one group; `paired documents`, `pairs <a>-<b>` | 02 |
| `lang-shares` | `--manifest F --record R [--group-floor 8]` | manifest, record, README | tokens, documents, groups per language; the 20% line; the size stop; thin-language lines | 02 |
| `md-tables` | `--manifest F --root DIR --record R` | manifest, corpus files, record | every file is the hashed file; tables by the product's rule equal the manifest and the record | 02, 03, 05, 06, 07 |
| `exp1-subset` | `--subset F [--questions F] --manifest F --overlap F --record R` | subset, questions, manifest, marks | every group is TRAIN and unmarked; `subset groups`, `subset chunks <code>` | 03 |

### Experiments, ingest, golden set (groups G1 to G4)

| Command | Arguments | Reads | Checks | Called by |
|---------|-----------|-------|--------|-----------|
| `exp1-cells` | `--questions F --record R` | question file (every asked question with `cell`, `question_language`, `passage_language`, `answerable`, `kept`, `language_check`, `quote_check`), record | asked and kept per cell; exactly the `underpowered` and `not read` lines the counts call for | 03 |
| `readings` | `--rules g1\|g4 --results F (--questions F \| --items F) --record R` | results file, question or item file, record | set sizes equal the file; every reading line recomputed from the intervals; prints the expected lines | 03, 07 |
| `env-sh` | `--file F [--arm configs/f2-v2-dense.json] [--allow NAME...]` | `env.sh`, arm file, `configs/site-variables.json`, README | registered pairs set with their values, no literal secret, no never-set name, the primary language of decision 3 | 05 |
| `doc-type` | `--manifest F... [--request F --response F] [--record R]` | backfill manifests, saved `tenant-documents` answer, README | the doc type of decision 12 on every manifest line and every stored `ready` document | 05 |
| `ingest-check` | `--manifest F --request F --response F --record R` | manifest, saved `tenant-documents` answer, record | readings `G2-3` and `G2-4` and their count lines | 05 |
| `isolation` | `--file F [--full R] [--empty E] [--min 5] [--full-outcome ok] [--empty-outcome empty]` | probe file (`probe`, `org`, `sources`, `outcome`) | the same probes hit in the full organisation and end empty, not in error, in the empty one | 05 |
| `golden-cells` | `--file F --record R --stage draft\|freeze [--calc F] [--count-label L]` | draft or frozen file, operand file, record | contract fields (G3-8), computed values recomputed, composition per half; reading `G3-3` | 06 |
| `golden-review` | `--returned F --draft F... [--draft-sha-record R] [--record R] [--min N]` | returned marks, checked draft, README | usable marks (of the draft, by a reader of both sides) reach decision 8; `reviewed items` | 06 |
| `golden-freeze` | `--all F --dev F --test F --returned F --draft F... --record R` | frozen files, marks, draft, record | ids, hash split, halves, hashes, counts, approvals (G3-5 to G3-7) | 06 |
| `miss-causes` | `--ranks F --misses F --record R` | arm-0 ranks, per-miss facts, record | causes in the registered order, per-cell miss counts, priorities S, P, X, T | 07 |

## Self-test

The planner ran every command on fixtures on 2026-12-04. On a missing input 44 of the 45 commands exit 1 with the reason; the 45th, `sql`, reads no file and refuses a malformed parameter. 123 pass and fail cases over fixture records and saved answers behaved as expected. The git-dependent commands (`pushed`, `preflight`, `auto-step`, `spend`, `owner-started`, `schema-pair`, `branch-at`, `on-branch`, `legal-finished`) were run in a temporary repository with a bare remote: 28 cases. `schema-pair --stage applied` and `grants` were also run against this repository's own tree: 236 listed migrations, 155 not folded, 157 first-apply calls, 156 re-apply calls at `a53cd9fc`, and the allow-list of the grant tests was read. The fixtures are not committed. No command was run against a live project: none exists, so the shape of the saved Vercel and Management API answers is taken from the vendors' documented fields (`vercel-state`, `env-names`, `target --projects` and `auth-urls` search the saved JSON for those field names wherever they stand).
