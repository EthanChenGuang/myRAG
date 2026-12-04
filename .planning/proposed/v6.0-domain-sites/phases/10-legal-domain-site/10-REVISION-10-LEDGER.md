# Phase 10 v2, revision 10: progress ledger

Final targeted re-check after revision 9 (`10-PLAN-CHECK-V2-ITER10-ISSUES.md`: 1 blocker, 1 warning, 2 info items). The scope of this revision was fixed to one issue id, the blocker E10-1. Its route was fixed by the owner on 2026-11-29 (option 2, relayed by the orchestrator): `score-arm.sh deploy` and `restore` never remove, add or change a variable that the first recording lists as `unreadable`, and both lists carry a non-secret identity of each such variable that `first-state --equals` compares. Everything else of the list (E10-2, F10-1, F10-2) is carried (section 4.7). Planning documents only: no product path was edited, no evaluation was run, no call to Vercel, to Supabase or to a paid API was made, and nothing was committed. `configs/` is untouched (`git diff f534917f -- configs` is empty). No cap, seed, metric, keep-rule threshold, reading or arm file changed, no task was added, no task type changed and no owner decision is new.

Status: E10-1 is closed (section 1). No locked decision of `10-CONTEXT.md`, no registered rule of `10-GATES.md` and no constraint of a plan stood against the owner's route, so no conflict is returned. Section 4 is the complete current carry list.

Every code claim below was read in the repository before the fix was written; paths are relative to the repository root, `P` stands for `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site`.

---

## 1. E10-1: a variable whose value cannot be read is never touched, and the restore is read against its identity

The defect. `score-arm.sh deploy` removed every `RAG_*` and `NEXT_PUBLIC_RAG_*` variable that was neither a pair of the arm nor a site constant of rule V-7. `RAG_SIDECAR_SECRET` is set on `rag-leg` as Sensitive (`OWNER-STEPS.md` Part 2) and is no site constant, so the first deploy deleted it, and no read can return its value. `first-state --equals` compared (name, second word) pairs, and such a variable read `unreadable` in both lists, so a restore that set it again with any value passed. The same held for every Sensitive `RAG_*` variable outside the site constants. The carried row R9-3 of revision 9 called this loud; for this case that was wrong.

What Vercel returns is taken from its documentation, never from a call. Two public pages, fetched by the orchestrator on 2026-11-29 without an account or a token and read from its saved copies:

- The list call, `GET /v10/projects/{idOrName}/env`: `https://vercel.com/docs/rest-api/reference/endpoints/projects/retrieve-the-environment-variables-of-a-project-by-id-or-name` (the page's own header gives the shorter address `https://vercel.com/docs/rest-api/projects/retrieve-the-environment-variables-of-a-project-by-id-or-name`; `last_updated: 2026-11-29`). Query `decrypt` (`true` or `false`: "If true, the environment variable value will be decrypted"). Per variable the answer documents `id` (string), `key`, `type` (one of `encrypted`, `plain`, `secret`, `sensitive`, `system`), `visibility` (one of `config`, `secret`; legacy rows omit it), `value`, `decrypted` (boolean), `createdAt` (number), `updatedAt` (number) and `target`. Only `key`, `securityIssues`, `type` and `value` are marked required. The answer has three documented shapes: one variable; `envs` with `pagination` (`pagination.next` is the mark of a further page); `envs` with `hiddenProductionEnvCount`.
- The two kinds of variable: `https://vercel.com/docs/environment-variables/sensitive-environment-variables` (`last_updated: 2026-08-28`). Vercel now calls them Config and Secret. "Secret values are write-only after saving." "Existing Sensitive environment variables are treated as Secret in the dashboard and API." A Secret cannot be turned into a Config in place. The legacy team policy "Enforce Sensitive Environment Variables" is deprecated.

What the documentation does not say, and what the fix therefore does not rest on as a fact: when `updatedAt` changes (row R10-2); whether `id` and `updatedAt` are present for every variable (they are not marked required; without them the recording is a stop, row R10-6); what `value` holds for a variable whose value is not shown (the fix never reads it for such a variable).

The fix.

| Where | What |
|---|---|
| `P/10-21-PLAN.md` line 155 (task 2, first paragraph), points (a) to (e) | (a) The recording is made from the list call with `decrypt=true`, and only from a complete answer: every page read, no `hiddenProductionEnvCount` above 0. (b) A variable is listed with the hash of its value only when the answer positively shows the value as readable (`type` `plain`, or `type` `encrypted` with `decrypted` true; and `visibility`, when present, `config`); every other variable is `unreadable`. (c) An `unreadable` variable is written `state to restore: <NAME> unreadable <SHA-256 of its identity>`, the identity being the text `<id> <updatedAt>` of the list answer. (d) An incomplete answer, or an `unreadable` variable without `id` or `updatedAt`: no line of the state is written, `plan 10-21 stopped: state to restore not recordable`, no preflight. (e) Before the first preflight the session runs `first-state --plan 10-21 --record ... --names 'state to restore'`; a variable in the way is `plan 10-21 stopped: unreadable variable in the way of the deploy`, no preflight. When no arm can run, neither stop is written |
| line 155, the clause in brackets of revision 9 | Replaced: the word `unreadable` no longer stands alone in place of the hash; it is followed by the hash of the identity. One of the two places where characters of a plan were replaced |
| line 157 (task 2, the `score-arm.sh` bullet) | `deploy` and `restore` never remove, add or change a variable that the recording lists as `unreadable`. `deploy` removes or changes a variable only when the recording lists it with a hash or when a `deploy` of the plan sets it; it refuses as a whole on a `RAG_*` or `NEXT_PUBLIC_RAG_*` variable that the recording does not list (`deploy refused: variable not in the recording`), and unless `first-state --names` passes (`deploy refused: first-state`). `restore` is not held by the check. A refused `deploy` is recorded with the start line of point (0) and `plan 10-21 stopped: deploy refused`; no reading `not run (...)` is written. The arm-by-arm statement of section 2 stands at the end of the bullet |
| line 181 (task 2, instructions) | The owner does not remove, add again or edit such a variable by hand from the first preflight until the restore, and pastes a line `deploy refused: ...` |
| line 208 (task 3, the `restore` subcommand) | `restore` puts back only what a `deploy` replaced or removed (variables that the recording lists with a hash) and takes away only what a `deploy` added; it has nothing to put back for a variable recorded as `unreadable` and never touches one |
| line 210 (task 3, after the owner's reply) | The list after the restore is read the same way, readable or not decided from that answer and never copied from the first recording; an `unreadable` variable is written `state after restore: <NAME> unreadable <SHA-256 of its identity>`. `environment restored: yes` only when every `unreadable` variable of the first recording is still there with the same identity. An identity that differs: `plan 10-21 stopped: unreadable variable changed`; the verify then stays failed on both answers to decision 46 (row R10-3). The clause "with `unreadable` where the first recording has it" was replaced: the second of the two replaced places |
| line 214 (task 3, instructions), line 215 (verification), line 227 (acceptance) | The same, for the owner and as the criterion |
| line 219 (task 3, `fails_when`) | What `first-state` now also fails on, on both paths |
| lines 29, 75, 78, 249, 270 | The truth of rule G16-11, the bullets "Cleanup after the end" and "Going on after a stop", threat T-10-98 and the list of record markers say the same |
| line 218 (task 3 verify) | Unchanged: the command line `first-state --plan 10-21 --record $R --names 'state to restore' --equals 'state after restore'` reads the new form through the same label |
| `P/checks/phase10_checks.py` lines 2164 to 2209 (`UNREADABLE_KEPT`, `STATE_ENTRY`, `state_lines`, `listed_twice`, `state_entries`), lines 2212 to 2289 (`cmd_first_state`), lines 66 to 69 (module docstring) | The check (section 3) |
| `P/10-GATES.md` line 17 (the note of revision 10), line 331 (G16-11, one sentence appended) | The registered sentences. V-7 and V-14 are unchanged: neither says how a variable of the deployment is removed or listed |

Choices made inside the owner's route, each the smaller one:

- The identity is written as a hash, not in clear, so the acceptance line of task 3 stands as it is ("counts, hashes, names and amounts only").
- The identity uses `id` and `updatedAt`. `createdAt` is left out: a variable that is added again has another `id`, so `createdAt` would add a third field that can be missing and nothing that the two do not show.
- One name, not a pattern, may stay in place as `unreadable` among the two prefixes (section 2).
- The session's check before the first preflight is the existing command `first-state` with `--names` alone, and `deploy` calls the same command. No command was added.
- `restore` is not held by any of this. It is cleanup, and a restore that refuses would leave the eval endpoint enabled.

What `first-state --plan 10-21` now fails on, beside everything of revision 9 (a second recording line, a recording line without its time, a recording later than the first start line of a step of an arm, also behind `earlier attempt (...)`, a variable listed twice, another number of lines than the recording line says, two lists after the restore, a name or a hash that differs):

- a line of either list that is neither `<NAME> <SHA-256>` nor `<NAME> unreadable <SHA-256>`: a bare `unreadable` (the record form of revision 9), a spelling of it, anything that is no SHA-256 in place of a hash, a line with the label that names no variable. No line with the label is passed over;
- an `unreadable` variable of the first recording that is missing after the restore;
- an `unreadable` variable with another identity after the restore (added again: another `id`; edited: another `updatedAt`);
- a variable that is readable in one list and `unreadable` in the other;
- a variable after the restore that the first recording does not hold;
- a recording in which a variable that `deploy` has to set or to remove is `unreadable`: every name that begins with `RAG_` or `NEXT_PUBLIC_RAG_` except `RAG_SIDECAR_SECRET`, and `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`.

A message names variables and a reason in words. It never holds a hash, an identity, or what a line carries in place of one.

What it cannot read (carried, rows R9-1, R10-1 and R10-2): the lines are written by the session from the list answer, because a saved answer would hold the values; that the script left the variables alone is seen only through the identity afterwards; and that `updatedAt` changes on an edit is taken from the name of the field.

The property, as it now stands: a restore that leaves a readable variable with another value fails `first-state` by its hash, and a variable whose value cannot be read is never removed, added or changed by the plan, which `first-state` reads after the restore through the unchanged identity of that variable, failing when it is missing, added again or edited. A record written the old way, with a bare `unreadable`, fails, so `environment restored: yes` cannot pass the task 3 verify on a comparison by name alone.

---

## 2. What a variable left in place can do to an arm

The question: can a variable that stays on the deployment because it is `unreadable` change what the eval endpoint returns for an arm, without anything showing it?

What the eval trace shows (`src/lib/rag-eval/trace.ts`, `buildEffectiveConfig`, lines 34 to 63). `rag_env` holds every `RAG_*` and `NEXT_PUBLIC_RAG_*` variable of the process (line 37) except: a name that matches `SECRET|KEY|TOKEN|PASSWORD|PASSWD|PWD|CRED|AUTH|DSN|PRIVATE|COOKIE|SESSION` (lines 10 and 38); a name that begins with `RAG_EVAL_` or `RAG_SIDECAR_` (lines 12 and 39); the three prompt variables, which appear as digests instead (lines 9, 40 and 47 to 50); and any variable whose value is an address with credentials (lines 11 and 43). Of the 207 `RAG_*` and `NEXT_PUBLIC_RAG_*` names that `src/lib/env.ts` mentions, 15 are hidden by their name alone, and not all of them are secrets: `RAG_CONTEXT_TOKEN_BUDGET` and `RAG_MAX_OUTPUT_TOKENS` are settings. `RAG_EVAL_RETRIEVAL_MIN_SIMILARITY`, read at `src/lib/rag/legacy/enhanced-retrieval.ts` line 98, changes the similarity floor of the legacy pipeline, which is the pipeline of `l0-default`, and the trace hides it by its prefix.

So "the trace does not show it" is no reason to leave a name in place. The check therefore admits one name and no pattern: among the two prefixes only `RAG_SIDECAR_SECRET` may be recorded as `unreadable` (helper line 2172). Any other one stops the plan before the first preflight (10-21 line 155, point (e)), makes every `deploy` refuse (line 157) and fails the task 3 verify (line 218).

`RAG_SIDECAR_SECRET`, read in the code. Its readers under `src/` (`grep -rn RAG_SIDECAR_SECRET src --include=*.ts`: 16 files):

| Reader | What it does without `RAG_SIDECAR_URL` |
|---|---|
| `src/lib/rag/generation/groundedness-client.ts` line 44 | `if (!baseUrl \|\| !secret)`: not checked (`scorer_unavailable`), with the secret or without it. The eval route asks for groundedness only on a request option (`src/app/api/internal/rag/run/route.ts` lines 1253 to 1270) and goes through this client |
| `src/lib/rag/generation/claims.ts` line 253 | the same branch: no call |
| `src/lib/rag/lang/langid-client.ts` line 49 | no answer (`null`); the caller goes on without the sidecar's language id |
| `src/lib/rag/security/prompt-guard-client.ts` line 110 | `not_configured` |
| `src/lib/rag/cache/index.ts` line 148, `src/lib/rag/cache/redisvl-http.ts` line 45, `src/lib/rag/deps.ts` lines 68 and 69 | the RedisVL cache stays off |
| `src/lib/rag/embeddings/bge-m3.ts` line 197 | `not_configured` (the sidecar route never falls back) |
| `src/lib/rag/ingest/parsers/sidecar-docling.ts` line 238, `src/lib/rag/security/hidden-text.ts` line 100, `src/lib/rag/ingest/wake.ts` lines 11 and 35, `src/lib/rag/ingest/invoice-client.ts` line 50 | ingestion only, and not configured without the address |
| `src/lib/rag/admin/provider-probes.ts` lines 334 and 343 | admin probes; they need both values |
| `src/lib/rag/ingest/callbacks/internal-auth.ts` lines 21 to 31 | the gate of six internal routes for a caller who sends the secret: `ingest/jobs/[id]/advance`, `detect-vlm`, `parse-external` and `translate`, `ingest/maintenance`, `source-reconcile`. None is the eval route |
| `src/lib/rag/ingest/callbacks/premium-continuation.ts` line 10 | the signing key of a parse continuation, used by an ingest callback |
| `src/lib/env.ts` line 173 | the typed reader |

Every client that calls out takes the same branch when the address is empty, whether the secret is set or not. So the secret alone changes nothing that the eval route computes.

`RAG_SIDECAR_URL` is not set during an arm. `deploy` removes it as before (it is no pair and no site constant; when it is readable it is put back by the restore and proven by its hash). No arm can register it: the trace never shows a `RAG_SIDECAR_*` name, so `check_run` would fail the pair (helper lines 740 to 742), and no file under `configs/` holds it. When it is itself `unreadable`, the check stops the plan.

Arm by arm:

| Arm | Organisation | Can `RAG_SIDECAR_SECRET`, left in place, change what the eval endpoint returns? |
|---|---|---|
| `l0-default` (Reference A) | R | No. The legacy pipeline, groundedness, the injection check and the query layer off (`configs/l0-default.json`); no client of the sidecar is configured without the address |
| `l1-production` (Reference B) | R | No. Its values come from the owner (`configs/l1-production.TEMPLATE.json`); whichever of them could use the sidecar (`RAG_GROUNDEDNESS`, `RAG_INJECTION_CHECK`, `RAG_SEMANTIC_CACHE`, `RAG_QUERY_LAYER`) meets the branch above: no address, no call, with the secret or without it |
| `legal-candidate` | L | No, for the same reason. The file is written by plan 10-20 under rule G15-3 and cannot hold the address |

A variable that the trace does show, left in place, would be a stray variable: `check_run` fails on it (helper line 748, "stray variable"; rule G8-2 (b)), on the probe trace of rule G16-4 (10-21 line 165, point (2)), before any sealed set is read. A site constant or a pair with another value fails on lines 742 and 746, a prompt variable on lines 750 and 753. Since revision 10 none of these can be reached with an `unreadable` variable, because the check stops earlier, before anything is deployed; the probe stays the second line behind it.

A variable outside the two prefixes (the keys of Supabase, OpenRouter, Voyage, DeepInfra and Cohere in `OWNER-STEPS.md` Part 2) was never touched by `deploy`, before this revision or after it. Nothing changes for them.

Result: no `unreadable` variable that is left in place can silently change an arm's answers. One thing does differ from before, and it is no answer of the eval route: the six internal routes stay open to a caller who holds the secret during the arms, as on every day before the plan (row R10-7).

---

## 3. Helper changes

55 commands, none new. One command changed, `first-state`, and only its part behind `--names` (plan 10-21). `first-state --plan 10-17` runs the same lines as before: on three fixture records the helper of revision 9 and the helper as it stands give the same exit code and the same text.

- New: `UNREADABLE_KEPT` (the one name), `STATE_ENTRY` (the two line forms), `state_lines` (every line with the label, none passed over), `listed_twice`, `state_entries` (the form of each line).
- `cmd_first_state`: the form check; the check of the names that may be `unreadable`; the comparison of the two lists by (kind, hash) with a reason in words for each name.
- The module docstring has a paragraph for revision 10.

Every changed hunk lies in the module docstring or in the `first-state` part: 7 hunks, one in the docstring (lines 65 to 69), one that adds the constants and the three functions (lines 2164 to 2210) and five inside `cmd_first_state` (lines 2212 to 2289). No other command reads a changed line. The helper stays read-only, standard library, no network.

Stricter than revision 9 in three more ways, all on lines that carry the label of a list: a second word that is no lower-case SHA-256 fails (revision 9 took any word); a line that the old pattern passed over fails (more words after the hash, a name alone, no name); and the name check above. On records that hold readable variables only, in the registered form, both helpers give the same result (self-test cases 8a to 8k).

---

## 4. Carried to execution (the complete current list)

Eight groups. 4.1 to 4.5 are the tables 6.1 to 6.5 of the revision-9 ledger as they stand; this revision fixes none of their rows. 4.6 is table 6.6 of that ledger with three rows changed, each marked. 4.7 holds the items of the final re-check that were not in scope. 4.8 holds what revision 10 itself leaves to a run.

### 4.1 Rows of revisions 5 to 7 that still stand

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| A7-3 (part) | The scripts `env.sh` and `arm.sh` that later plans write for themselves are not grepped for the mode line (A8-25 names the same for the scratch copy of plan 10-05) | 10-12 task 1, 10-14 task 2, 10-17 task 1, 10-19 task 1 | `run` fails a trace whose `effective_config.deployment_mode` is not `multi-tenant`; `logged --need NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant` on every rebuild command |
| F7-1 (part) | That the start check was run before the report of a write run and before the label read of 10-13 task 2 has no saved output (10-10 and 10-22 save theirs) | 10-04, 10-13, 10-14, 10-17, 10-19 at each write run | `owner-go` afterwards: a go at or after an outcome's question line without the owner's line fails; the phase verifier runs `stop-answers --plan <plan id>` |
| A7-5 (info) | The registered query `operator-account` shows the account is separate, not its admin row and its three memberships | 10-04 task 4 | the first admin-route call of write run W-13-0 or W-14-1 answers 401 or 403 without them; the phase verifier reads the two tables |
| C7-22 (info) | The tenant key in `tenant-data-e.request.json` is not compared with organisation E's | 10-14 task 3 | the phase verifier compares the key of the saved request with the hash of E in the site record; a request with L's key cannot return zeros after W-14-1 |
| D7-13 (info) | A source of several files can need a further write run, with its own stop, when a further file's repeated dry run gives other counts | 10-17 tasks 1 and 2 | `owner-go --all W-17` checks every id the plan makes; `term-applies` checks every apply against its dry run |
| C7-11 (part) | That no label changed between the last read and the promotion follows from the closed station, not from a comparison of the two reads | 10-13 task 3 | `real-freeze` reads G14-3 again from the promoted file; a difference ends the plan with `G14: not met: no real set` |
| Beside the issues (revision 7) | That the import route accepts the header-only export of an empty layer as a `replace` and returns the empty hash was read in the code, not run; revision 8 uses the same restore for the cleanup write run | 10-17 task 3, with no kept source or on the ended path | `layer-state --build-label` (`restored`) on the normal path and `layer-state --equals-label 'layer before'` on the ended path fail when the hash after the restore differs from the line `layer before` |
| D6-22 (part) | That `window_end` of the usage line is the end time the owner replied, and that the report was saved after it | 10-15 tasks 2 and 3 | the phase verifier compares `window_end` in `usage-pilot.jsonl` and `usage-stage1.jsonl` with the reply and the save time of the report; `spend` checks hash, key label, order and overlap |
| D6-23 (part) | That the line `GPU billed amount` is the total of the saved statement | 10-18 task 1 | the phase verifier reads the statement under `finetune/provider-usage/` against the line; the verify fails above $25.00 |
| A6-1 (part) | That `exp3.py` as written writes `run-head.txt` before any arm | 10-07 task 2 | the task's verify: `FAIL pushed: ... holds no starting commit` |
| A6-2 (part) | That the probe members resolve to R and E | 10-05 task 3 | `isolation --full R` fails when R's probes return no sources; `g2-5-members.log` names the rows made and removed |
| B6-5 (sweep) | Every CLI of the phase loads `.env.local` when present; only 10-10 task 3 checks its checkout by itself | 10-13 tasks 1 and 2, 10-19 task 1, 10-14 task 3, 10-17 (the local processes) | `preflight` of the plan's steps refuses a checkout with a `.env*` file; for a task without a step, `ls -a` before the first command (rule V-7) |
| D6-17 (sweep) | The backfill lines of 10-05 and 10-14 still pipe through `tee` | 10-05 task 2, 10-14 task 2 | the saved reports' own lines and the ingest checks of G2-3 and G9-2; `${PIPESTATUS[0]}` when the executor writes the line |
| C5-14 (sweep, revision 5) | The ingest checks behind G2-3, G2-4, G2-5 and G9-2 rest on read queries the executing session writes, not on registered queries | 10-05 task 3, 10-14 task 2 | the saved query texts and unedited answers (`baseline/g2-queries/`, `runs/l-index/g9-queries/`), which the verifier runs again |

### 4.2 Warnings of iteration 8 (not fixed in revision 8)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| A8-11 | The task 3 verify of plan 10-02 passes once the manifest exists and the task 4 verify neither negates the wait line nor compares the tokens, so a corpus above 20 M tokens could close the plan without the owner's reply | 10-02 task 4 | the verifier sums `tokens` in `manifest.csv` and fails above 20 M unless the record carries the owner's relayed reply |
| A8-12 | The task 2 verify of plan 10-01 does not negate `waiting for the owner: project facts`, and an earlier correct line beside a later bad one can pass | 10-01 task 2 | the verifier checks the last `project status`, `region` and `organisation plan` lines and that no wait line remains |
| E8-2 | When an arm's real read is `not run (cap)` mid-run while a candidate exists, the plan does not name the public-kind reading the verifies accept | 10-21 task 2, the executor | the task 2 verify fails loudly in `scorecard-runs` or `public-kind` |
| E8-3 | The non-gating golden v1 TEST table of plan 10-23 has no branch for a golden-test read that was not run or failed | 10-23 task 1, the executor | the phase verifier checks the non-gating table against the lines `read <arm>.golden-test` of plan 10-21 |
| B8-1 | `stop-answers ... \| tee .../dry-runs/start-check.txt` runs before any step creates `dry-runs/`, and no `mkdir -p` precedes it | 10-22 task 2 | the task 2 verify: `grep '^ok stop-answers' dry-runs/start-check.txt` (loud, before any write) |
| C8-11 | On a reopened window the export returns only the later batch, and a batch of no-answer items alone reads `G14-3 before promotion: FAIL (0 of 0 ...)`, so the way back for a no-answer shortfall cannot reach both readings PASS without an answerable question | 10-13 task 3, the executor on a no-answer shortfall | the output of `real-labels --golden` names `0 of 0 answerable` |
| C8-12 | The reviewer's brief says "one category out of three per item", while the label route forces a no-answer category exactly when `answerable` is false | 10-13 task 1, the writing brief | the G14-5 reading of `real-labels` |
| C8-13 | The session names review item ids for relabelling, and the panel shows the id only in DOM attributes | 10-13 task 2, the executor at a `labels before promotion` wait | a second `real-labels` read that still lists the same ids |
| D8-11 | `layer-state --build-label` checks that the named build is kept and matches its last apply, and never reads the `terminology union:` lines | 10-17 task 3 | the phase verifier derives the build of rule G10-9 from the union, dense and kept lines and compares it with `final layer build` |
| D8-12 | `term-applies` cannot tell a first file sent by `merge` (delete 0) from one sent by `replace`; the responses do not record the mode | 10-17 tasks 2 and 3 | the verifier compares the layer's entry count after each build (export or versions read) with that build's line `entries after import` |
| D8-13 | `lexical dictionary: not run (no source kept)` is matched by its own line, without its cause in `terminology.md` | 10-19 task 3 | the verifier cross-reads `terminology.md` for `final layer build: restored` or `terminology arms: not run (` |
| A8-21 | `ranks.jsonl` holds no top-10 chunk ids or versions of arm 0, so `wrong_version_in_top10` cannot be derived from a saved file | 10-07 task 2, when `exp2.py` is written before the stop (it saves the arm-0 top-10 chunk id, lineage and version per item) | the phase verifier recomputes `wrong_version_in_top10` from the saved top-10 file and flags the cause when no such file exists |
| A8-22 | The G3-3 composition reading, the G3-4 per-type error reading and the rejection-rate part of G3-5 are grepped from lines a session wrote | 10-06 task 3 | the phase verifier recomputes G3-3 from `golden-v1.jsonl`, G3-4 from `spotcheck.json` and the G3-5 rejection rates from `review/returned.csv` |
| D8-21 | After decision 46 (a) on `GPU billed amount above the cap`, nothing says that the old line of `usage-gpu.jsonl` is replaced by the line from the corrected statement | 10-18 task 1, the continuation run | `spend --steps OS-18-1` recomputes and fails on a doubled line |
| D8-23 | A non-zero A6, A7-outside or A8-outside count fails the verify without a named stop line in the task | 10-15 task 3 | `stop-answers` in the task 3 verify holds the plan as a wait |
| D8-24 | The consent grant line in `operations-10-15.md` is read by no verify except a negated `grep` that passes on a missing file (T-10-75, high) | 10-15 task 3 | the phase verifier checks the operations file for the grant line whenever `owner started OS-15-1` stands |

D8-22: fixed in revision 8 (section 5 of `10-REVISION-8-LEDGER.md`), not carried.

### 4.3 What revision 8 itself leaves to a run

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R8-1 | The cleanup lines `station closed: ...`, `pod and volume deleted: yes`, `local processes after the end: none running` and `probe members left after the end: 0` are written from the owner's reply or after the session's own command and are not recomputed from a file | the last task of 10-05, 10-13, 10-14, 10-17, 10-18 on the ended path | the verify fails without the line; the phase verifier reads `g2-5-members.log` (as many removals as writes) and the output of `stack.sh stop`, and asks the owner for the host account's pod list |
| R8-2 | A wrapper call that dies between starting and stopping its application process (`arm.sh`, `cold.sh`, `prompt-arm.sh`; the one process of 10-10 task 2 and of 10-19 task 1) leaves a local process, on every path, and no line asks for it | 10-10 task 2, 10-12, 10-16, 10-17, 10-19, when the wrapper is written (a shell trap ends the process on every exit) | rule V-14 (revision 8) tells the session to end a process left running; the phase verifier lists the processes of the run checkout |
| R8-3 | Between a stop of 10-21 task 2 that follows a deployment and the owner's answer to decision 46, the eval endpoint stays enabled on the public address (the secret lives only in the owner's terminal); nothing is skipped, the restore waits for the answer | 10-21 task 2 (the stop report says so) and the owner | after the answer: the task 3 verify, on both answers. Before it: none; the restore's preflight fails while the stop line stands |
| R8-4 | The statistics rebuild that follows a roll-back on the ended path of plan 10-19 has no saved output (it has none on the normal path either) | 10-19 task 3 | `rag:lexstats -- check` in a BM25 process, which the verifier can run; the roll-back itself is read by `logged` |
| R8-5 | `probe_g25.py --remove-only` finds the members by the address form the script gives them; that form is fixed when the script is written | 10-05 task 3 | `g2-5-members.log` after the mode ran; the phase verifier counts `member` rows of R and E |

### 4.4 Info items of iteration 8 (carried as they stand)

| Id | What the item says, in one sentence | Plan and task | Check, where one exists |
|---|---|---|---|
| A8-13 | The acceptance line "names the production branch" of 10-01 task 3 is not checked by its verify | 10-01 task 3 | the phase verifier reads the README line of the production branch |
| A8-14 | On the G5-9 repair path a rerun repeats paid step OS-03-1 under the same id and cap, and the plan does not say so | 10-03 task 2, the continuation run | `auto-step` and `spend` over the usage file, which counts both attempts against the cap |
| A8-15 | "At least 30 norm-citing" and "no-answer about TRAIN groups outside the subset" (D-15) are not checked by a verify | 10-03 task 2 | the phase verifier counts both in the private question file |
| B8-2 | The start check through `\| tee` does not stop the shell at call time; only the later verify catches it, and both routes are dry | 10-10 task 2, 10-22 task 2 | the verify greps `ok stop-answers` in the saved file |
| B8-3 | The repair after `plan 10-11 stopped: G7-9 FAIL` (route (a)) is not described; route (b) is executable | 10-11 task 2, the continuation run | the readings of G7-9 in the task 3 verify after the repair |
| C8-14 | The order check of `real-labels` compares line positions, not times | 10-13 task 2 | none needed (harmless) |
| C8-15 | The task 3 verify of plan 10-13 accepts `G14: not met: no real set` with the outcome line on any path | 10-13 task 3 | the outcome line is the end of the phase; since revision 8 the same exit also counts the closing lines of reopened windows |
| A8-23 | In 10-05 task 1, 10-06 task 1 and 10-07 task 1 an early wait comes before the sentence that creates the record | those tasks | loud: the verify fails on the missing record file |
| A8-24 | A replacement operator account after the shared-mailbox wait is not named as a new write run W-04-2 | 10-04 task 4 | `owner-go --all W-04` |
| A8-25 | The verify of 10-05 task 1 checks the saved copy `baseline/env.sh`, not `$S/env.sh` | 10-05 task 1 | already carried as A7-3 (part): `run` reads the deployment mode in the trace |
| D8-25 | An owner error before the pod exists has no named reading and falls to the generic stop of rule V-14 | 10-18 task 1 | `stop-answers`; since revision 8, after such a stop and answer (b), task 3 asks for `pod and volume deleted: yes` |

### 4.5 Items of the targeted re-check after revision 8 that were not in scope (carried as they stand)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| E9-4 (warning) | The stop report after a deploy says only that the eval endpoint is enabled until the restore; what it has to tell the orchestrator is not specified (the endpoint is enabled on `rag-leg.laoxiang.app`, the scopes are R and L only, the secret is only in the owner's terminal, the restore waits for the answer to decision 46, and both answers lead to the restore) | 10-21 task 2, point (0) | the phase verifier reads the stop report for that sentence (the same state as row R8-3) |
| F9-2 (warning) | In plans 10-17 and 10-14 the local application process is started before the line the leading branch reads (`layer before: ...`, `owner go W-14-<n>`); a stop in between and answer (b) pass with the process possibly running | 10-17 task 3, 10-14 task 3 | `stop-answers --unless-label` on a line written when the process is started; until then rule V-14 (revision 8) tells the session to end a process left running, and the phase verifier lists the processes of the run checkout |
| F9-3 (warning) | On the ended path of plan 10-19 the statistics rebuild that follows a roll-back is not checked (the same as row R8-4) | 10-19 task 3 | `logged` on the two saved statistics outputs when the base scores with BM25; `rag:lexstats -- check` in a BM25 process |
| F9-4 (warning) | `probe members left after the end: 0` is read by `--closed-label` only; the made and removed lines of `g2-5-members.log` are not counted (part of row R8-1) | 10-05 task 3 | the count of made against removed lines in `g2-5-members.log`; the phase verifier counts the `member` rows of R and E |
| F9-5 (info) | For `probe_g25.py --remove-only` the scratch script may be gone in a continuation session; the plan does not say to write it again | 10-05 task 3, the continuation run | `g2-5-members.log` after the mode ran (row R8-5) |

### 4.6 What revision 9 itself leaves to a run (three rows changed by revision 10, each marked)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R9-1 (changed in revision 10) | The lines `state to restore: ...` and `state after restore: ...` are written by the session from the list answer and are not recomputed from a saved answer, because a saved answer would hold the values; `first-state` compares the two lists and their order in time, not the deployment; since revision 10 a variable whose value cannot be read is no longer compared by its name only but by the hash of its identity, which the session writes as well | 10-21 tasks 2 and 3 | the phase verifier reads the list answer of `rag-leg` against the lines `state to restore: ...`: the names, and for every `unreadable` variable the SHA-256 of `<id> <updatedAt>`, for which no value is needed; `git log -p -- eval/reports/phase-10-live/scorecard.md` shows whether the recording changed after its first commit |
| R9-2 | A recording replaced in place after a preflight of an arm passed, while no start line of that step stands, is not seen by `first-state` (the saved preflight carries no time); it needs two rules broken at once | 10-21 task 2, the continuation run | the history of the record, as in R9-1; `owner-started` in the task 2 verify asks every step that ran for its start line |
| R9-3 (rewritten in revision 10) | Where `score-arm.sh` keeps the values of the readable variables that its first `deploy` replaces or removes is not specified (the record holds hashes, the script files hold no key value); after a stop that outlasts the owner's terminal, or after the scripts were written again, the script may no longer have them. The part of this row about a variable whose value cannot be read is gone: the script no longer removes or changes one (it was the defect E10-1, and the row called it loud, which was wrong) | 10-21 task 2 (when the script is written) and task 3 | loud: `first-state --equals` fails until the lines after the restore hold the names and hashes of the first recording, so a restore to another state cannot close the plan; a readable variable can be set back by hand from the site record of plan 10-04 and is then proven by its hash |
| R9-4 (E9-3) | That `score-arm.sh` runs `restore` and nothing else under step OS-21-5, and `restore` under no other step, is a requirement on a scratch script; no saved file shows it | 10-21 task 2 | the phase verifier greps `score-arm.sh` for the binding of subcommand and step; a `deploy` or a read under OS-21-5 would also need an owner command that no session prints |
| R9-5 (E9-2) | `owner ran no deploy for <step id>: <UTC time>` is the owner's statement, written by a session from the relayed reply | 10-21 task 3 | `owner-started` refuses the reading without the line; the phase verifier reads the deployment list of `rag-leg` for a production deployment after the passed preflight |
| R9-6 (sweep) | A before-read that only a guard uses is saved again when its task is run again after the plan changed the state: `status-before.txt` after `create` (10-19), the read of the review items when more than the check item exists (10-13); the guard then fails, and the plan does not say that the first file is kept | 10-19 task 1, 10-13 task 1, the continuation run | loud: `chunking-status` (`profile rules-768 already existed before create`), `real-freeze` (the answer must hold exactly the check item) |
| R9-7 (beside the sweep, not swept; described again in revision 10) | A narrow SILENT case on the legal eval index: in plan 10-19, after a roll-back of the stemming relex, a stop, an answer (a) whose rerun runs the stemming relex again, and then an answer (b), the old line `stemming rolled back: yes` and the old roll-back output `relex-stem-rollback.txt` satisfy the ended branch, which does not run the `index-state` lexical-version check, so L can keep the stemmed lexical text under a record that reads rolled back; not followed through the other plans of the revision-8 sweep, not run | 10-19 task 3, and the last task of the plans of the revision-8 sweep, on the path (a) then (b) | after any decision-46 answer in 10-19 that follows a relex, the phase verifier runs the `index-state` lexical-version check before the plan is closed; the verifier also compares the file times of a relex output and its roll-back output. Silent without that check |

### 4.7 Items of the final re-check after revision 9 that were not in scope (carried as they stand)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| E10-2 (warning) | If the Vercel team enforces Sensitive variables for production, every variable that `deploy` or `restore` adds again comes back unreadable, so a variable recorded with a hash reads `unreadable` after a correct restore and `first-state` fails for good, with no registered reading; still open, and narrower than the issue states, because Vercel's documentation of 2026-08-28 calls that team policy deprecated | 10-21 task 3 | loud: `first-state --plan 10-21 --equals 'state after restore'` fails on the first such variable (it is readable in one list and `unreadable` in the other); when the policy made the `RAG_*` variables unreadable before the recording, the check of revision 10 stops the plan earlier, before the first preflight |
| F10-1 (info) | Once a plan is ended by decision 46 (b), any write run of that plan whose report word is `cleanup` passes the `after outcome:` gate; the helper cannot tell a real restore from another write with that word | 10-17 task 3, the cleanup write run (helper `owner-go`, `ended_by_owner`) | held by the owner's go and the report before it, and in plan 10-17 by `layer-state --equals-label 'layer before'`; the phase verifier reads the write lines of a cleanup write run against its report. Silent for a write that is no restore, which needs the owner's go on its report |
| F10-2 (info) | `ended_by_owner` reads any record of the phase that carries both lines naming the plan, not only the plan's own record | 10-17 task 3 (helper `owner-go`) | none needed: the two lines are bound to the plan id, so the lines of another plan never match. Harmless |

### 4.8 What revision 10 itself leaves to a run

Each row says whether it is loud or silent.

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R10-1 | That `score-arm.sh` leaves every variable recorded as `unreadable` alone, removes or changes only what the recording lists with a hash or the plan itself set, refuses on a `RAG_*` variable that the recording does not list, and runs `first-state` before the first change of every `deploy`, is a requirement on a scratch script; no saved file shows it | 10-21 task 2, when the script is written | read after the fact by the identity comparison of `first-state --equals` (a recorded `unreadable` variable that was touched is missing or has another identity) and by the phase verifier, who greps `score-arm.sh` for the four rules. Loud for every recorded variable; silent only for a variable added to the deployment after the recording that a script without the refusal removes, which needs two faults at once |
| R10-2 | That `updatedAt` changes when a variable is edited, and at no other time, is taken from the name of the field; the documentation names the field and does not describe it (list call, page dated 2026-11-29) | 10-21 tasks 2 and 3 | none before a run. If an edit left `updatedAt` as it was, an edit in place by a script that breaks R10-1 would not be seen: silent, two faults at once (a removal and a new variable still give another `id`). If `updatedAt` changed without an edit, `first-state --equals` would fail after a correct restore: loud, then row R10-3 |
| R10-3 | When the identity check fails after a real run (an `unreadable` variable is missing or has another identity after the restore), the plan cannot close on its verify on either answer to decision 46: the first identity cannot be made again, no script or session can put the value back, and no reading is registered for the case; the owner sets the variable again by hand | 10-21 task 3 (`plan 10-21 stopped: unreadable variable changed`; `eval endpoint disabled: yes` is still written on its own conditions) | loud: `first-state --equals` fails and stays failed. What follows is the orchestrator's standing rule for a stop after a deployment (restore first, compare against the first recorded state, then continue or end), decided outside the plan |
| R10-4 | That the session ran `first-state --names` on the recording before the first preflight has no saved output | 10-21 task 2, point (e) | every `deploy` runs the same check before its first change (row R10-1), and the task 3 verify runs it on the same lines. Loud; with the session's run and the script's run both skipped it is loud only after the reads, at the task 3 verify |
| R10-5 | A recording that fails `first-state` and is found only after the first preflight passed cannot be made again (revision 9: the recording is kept once a step of an arm may have started), so the plan cannot close on its verify; it needs the session to have skipped the check of point (e) | 10-21 task 2 | loud: `deploy` refuses (`deploy refused: first-state`, then `plan 10-21 stopped: deploy refused`) and the task 3 verify fails; then as row R10-3, the orchestrator's standing rule |
| R10-6 | Whether the list answer carries `id` and `updatedAt` for a variable whose value it does not show, whether `decrypt=true` returns the values of the readable ones on the list call, and whether the answer given to the session's token is complete, is known only at the first read: the documentation names the fields, marks neither `id` nor `updatedAt` as required, and no call was made | 10-21 task 2, points (a) to (e) | loud, before anything is deployed: `plan 10-21 stopped: state to restore not recordable`, or, when no value comes back decrypted, `plan 10-21 stopped: unreadable variable in the way of the deploy`. The repair of rule (b) or (c) would be a new commit of the gates file and the plan before the run (D-13) |
| R10-7 | `RAG_SIDECAR_SECRET`, left in place during the arms, keeps six internal routes (the ingest callbacks, maintenance, source reconcile) open to a caller who holds it, as on every day before the plan; until revision 10 `deploy` took the secret away for the time of the arms. None of the routes is the eval route, and a write to an index through them during an arm is read by no check of plan 10-21 (the index state of L is read in task 1, before the runs) | 10-21 task 2 | the phase verifier reads the registered query `index-state` for R and L after the runs against the records of plans 10-13 and 10-19. Silent, and it needs a caller who holds the secret |
| R10-8 | A variable of `rag-leg` that the owner removes, adds or edits by hand between the recording and the restore makes the lists differ; the plan asks the owner not to do so for a variable whose value Vercel does not show, and cannot prevent it | 10-21 tasks 2 and 3 (the instructions of both tasks; `OWNER-STEPS.md` line 358) | loud: `deploy refused: variable not in the recording` for a new `RAG_*` variable, and `first-state --equals` for every other change; for an `unreadable` variable then row R10-3 |

---

## 5. Registrations of revision 10, and owner-facing points

Listed in the revision note at the top of `10-GATES.md` (line 17). The diff of the gates file is additions only: one new line (the note) and one sentence appended to one rule cell (G16-11, line 331); a script compared every old line with its new text (348 of 348 old lines are kept as the beginning of a line, in order; 0 characters removed).

Changed record line forms (plan 10-21): `state to restore: <NAME> unreadable <SHA-256 of its identity>` and `state after restore: <NAME> unreadable <SHA-256 of its identity>`, in place of the bare `<NAME> unreadable` of revision 9, which now fails. The lines of a readable variable are unchanged. No new file is saved. The record still holds counts, hashes, names and amounts only.

Stop lines the plan can now write, all of the registered form `plan <id> stopped: <rule or check>` of rule V-14 (D), with no new reading and no new owner decision: `plan 10-21 stopped: state to restore not recordable`, `plan 10-21 stopped: unreadable variable in the way of the deploy`, `plan 10-21 stopped: deploy refused`, `plan 10-21 stopped: unreadable variable changed`. Lines the script prints, which are not record lines: `deploy refused: first-state`, `deploy refused: variable not in the recording`.

Stricter, not weaker. A record on which `first-state` failed in revision 9 passes now in one case only, which is the fix itself: its lists hold lines of the new form `<NAME> unreadable <SHA-256>`, which the helper of revision 9 did not read (it then failed on the count). Everything else that failed still fails, and four things fail that passed: a bare `unreadable`; a second word that is no SHA-256; a line with the label that was passed over; a recording in which a variable that `deploy` has to set or to remove is `unreadable`. No verify of another plan reads any of this.

Owner-facing (`OWNER-STEPS.md` line 123, one sentence added in Part 2; line 358, one sentence added at OS-21-5; no new decision, no change to `MILESTONE-DELTA.md`):

- The scripts of plan 10-21 no longer take away a variable that was on the site before the first deploy and whose value Vercel does not show (a Secret, formerly Sensitive). `RAG_SIDECAR_SECRET` stays on the site during the arms. The eval secret, which the plan itself adds, is removed by the restore as before.
- From the first preflight of the arms until the restore, the owner does not remove, add again or edit such a variable by hand.
- Two stops are possible before anything is deployed: the state cannot be recorded (the list answer is incomplete or carries no identity), or a variable that the deploy has to set or to remove is one whose value cannot be read (for example an eval secret left from earlier). The repair of the second is the owner's own change of that variable on Vercel.
- If an identity differs after the restore, the plan cannot close on its verify, on either answer to decision 46. The owner sets the variable again by hand, and the orchestrator's standing rule decides what follows. This is stated in the plan (line 210) and is row R10-3.

Other documents: `10-PLAN-INDEX.md` (title, the paragraph "Revision 10", the row of plan 10-21 in the cleanup table), `10-VALIDATION.md` (section "Revision 10 additions").

---

## 6. Self-check results

| Check | Result |
|---|---|
| Fixture self-test of revision 10 (`selftest10r.py` in the session scratchpad, run with `python3 -I`; it runs the helper file of the phase directory) | 85 cases, 0 unexpected, 78 helper runs (table below) |
| `bash -n` on every `<automated>` block | 69 blocks in 23 plans, 0 failures; plan 10-21: 3 blocks, 0 failures |
| Helper calls of plan 10-21 parsed by the helper's own argparse | 30 calls, 2 of them `first-state`, 0 failures; the call of point (e) parses as written |
| `python3 -I P/checks/phase10_checks.py --help` | 55 commands, `first-state` among them |
| `check.decision-coverage-plan` | 63 of 63 covered |
| `verify.plan-structure`, all 23 plans | valid, 0 errors; plan 10-21: 3 tasks, 0 warnings; its front matter parses and validates (schema `plan`) |
| `git diff --stat f534917f -- P/configs` | empty |
| `git status --short` | 6 modified files and this ledger, all under the phase directory or `.planning/research/legal/`; no git write was made |
| Gates diff | additions only: 1 new line (the note), 1 rule cell appended to, 0 characters removed |
| Plan files | 10-21: additions, and two clauses replaced (line 155: the bracket about `unreadable`; line 210: "with `unreadable` where the first recording has it"). The other 22 plan files are byte-identical to revision 9 |
| Helper diff | 7 hunks, all in the module docstring (lines 65 to 69) or in the `first-state` part (lines 2164 to 2289) |
| The orchestrator-side script of the scratchpad (`verify10/verify.py`, read-only) | 9 of its 10 lines ok (changed paths, `configs/` twice, milestone files, gates additions only, `bash -n`, plan structure, decision coverage, no model identifier or secret-like value). Its line on helper calls reports 3 of 459 calls as refused by argparse, in plans 10-15 and 10-19, which are byte-identical to revision 9: a shell variable stands where the parser wants a number (`--min $M`, `--trace-lexical-version $V`) and one call is cut at the `;` inside a `$(for ...)`. The helper of revision 9 gives the same three messages on the same arguments; they are a reading of that script, not of this revision |

The self-test (`selftest10r.py`, 85 cases, 0 unexpected). Every name, id, time and value in it is invented.

| What | Cases | Result |
|---|---|---|
| The identity of an `unreadable` variable (1 to 4) | 6 | same identity in both lists passes; added again (another `id`), edited (same `id`, another `updatedAt`) and missing after the restore fail; the messages name the variable and the reason |
| A readable variable with another hash (5) | 1 | fails |
| A bare `unreadable` (6a to 6e) | 5 | fails in the first list, in the second and in both; a record with every such variable bare in both lists fails on the helper as it stands and passes on the helper of revision 9, which is the defect E10-1 |
| Readable in one list, `unreadable` in the other (7) | 3 | fails both ways; the message says so |
| What revision 9 failed on (8a to 8k), each on both helpers | 22 | a second recording line, a recording later than the first start line (also behind `earlier attempt (...)`), a name twice, a count that differs, two lists after the restore, no recording line, a recording line without its time and an eval variable left after the restore fail; a restored record and a recording in the minute of the first start pass; the helper of revision 9 gives the same result in all eleven |
| `first-state --plan 10-17` (9a to 9c), each on both helpers | 6 | one line read before the first go passes; a line recorded after the first go and two lines fail; exit code and text equal those of the helper of revision 9 |
| The two `first-state` calls of the task 3 verify of plan 10-21, cut from the plan file as written and run in a fixture root that holds a byte copy of the helper at the same relative path and the record at `eval/reports/phase-10-live/scorecard.md` (10) | 8 | two calls found; both pass on a record with the same identities and fail on a variable added again and on a bare `unreadable` in both lists |
| `--names` alone, the check before the first preflight (12) | 18 | passes with keys outside the two prefixes and `RAG_SIDECAR_SECRET` as `unreadable`, also on a record that holds nothing after the recording; fails for `RAG_EVAL_SECRET`, `RAG_SIDECAR_URL`, `RAG_CONTEXT_TOKEN_BUDGET`, `RAG_PIPELINE`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE`, `NEXT_PUBLIC_RAG_INGEST_REALTIME` and `RAG_SYSTEM_PROMPT`, each also with `--equals` and equal identities; fails on a bare `unreadable` |
| A line of another form (13) | 10 | a value in place of the hash, `Unreadable`, `unreadable,`, `unreadable (no id)`, twelve hex, a hash in capitals, a word after the hash, a name alone, an id and a time in clear, and a line that names no variable all fail |
| A variable added after the recording; the line prefixes (14, 15) | 5 | a variable that the first recording does not hold fails; list items in back-ticks, more than one blank before the hash and CRLF line ends pass; a bare `unreadable` in back-ticks fails |
| No output holds a hash, an identity, an id, a time or a value (11) | 1 | 0 found in the output of 78 helper runs |

Not run: `score-arm.sh` does not exist yet (plan 10-21 writes it in its scratch directory), so none of its rules was run; they are requirements, row R10-1. No call to Vercel was made, so what the list answer really carries is row R10-6. The normal branch of the task 3 verify of plan 10-21 was not run end to end (its spend check needs the complete run files of an arm, as revision 9 noted); its `first-state` call was run as written.

Files changed: `10-21-PLAN.md`, `10-GATES.md`, `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `checks/phase10_checks.py`, `.planning/research/legal/OWNER-STEPS.md`, and this ledger. `git diff --stat` against the starting commit `a8b0e718`: 6 files, 129 insertions, 30 deletions (a changed line of a plan or of the gates is one long line and counts once on each side), and this ledger as a new file. A directory `checks/__pycache__/` stands beside the helper; it is ignored by git, was there before this revision started, and was not written by it.
