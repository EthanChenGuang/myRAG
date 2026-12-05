# Phase 11 (Finance): golden set v1 record (plan 11-06)

Gates file commit: f005cc91748c9b3ca95f677a4a33713d2c31265d (`11-GATES.md`, 2026-12-04). Branch `exec/11-06`, started from `origin/main` 8b4f26f3 with `exec/11-02` (6b4a30d3) merged; `exec/11-04` (66b12d9a) is an ancestor. `pushed`: ok. Counts, hashes and readings only; no question, answer, quote or operand text.

## Task 1, part A (no model called)

Decisions read by value (2026-12-05): 4 (golden-draft) = approved; 13 = (a); 11 (E-06) = yes; 6 = (a) it and en (reviewer not named yet); 7 = (b); 8 = 300.

Corpus (rule G5-13): restored from the finance bucket `eval-artifacts`, prefix `finance-corpus/2026-12-05/` (`SHA256SUMS` sha256 7a2e6085cf492ed35b41fe9b9c1921e57265468a2e51daeab035cd266c9701cb; `carry/corpus-carry.tar.gz` checked against it), extracted into `PRIV/corpus`. The originals under `src/` are not needed by this plan and were not downloaded (restore step 4: only when a plan needs originals). `md-tables`: ok (212 files, 5,976 tables, none without a header row); `manifest sha256` of `corpus.md`: ok. Calls: `operations-11-06.md`.

egress E-06: allowed
drafting vendor rows: E-06
anthropic route (OS-06-1): direct API, claude-sonnet-5-5, claude-opus-5-5

Drafter and redrafter `claude-sonnet-5-5` (the model of `eval/config/draft.json`), spot-check reader `claude-opus-5-5`, Message Batches, key from `MYRAG_EVAL_ANTHROPIC_KEY` through `rag_eval.golden_review.credentials` only. Driver: `eval-finance/golden_draft.py` on `ops/orchestrator-briefs` (16feebaf).

### Sources (`golden_draft.py sources`)

Passages offered by DEV and TEST groups (text / table passages): DEV en 1,769 / 933, DEV it 1,280 / 197, DEV zh 95 / 0; TEST en 1,035 / 687, TEST it 2,141 / 623, TEST zh 123 / 0. Groups: DEV en 12, it 10, zh 15; TEST en 9, it 11, zh 15. The Chinese part of the corpus holds no table in DEV or TEST (regulator and standard-setter text only, see `corpus.md`).

Requests to draft: 956 (1,152 registered with the surplus). Counts to draft per type, cell and half:

| type | cell | DEV | TEST | registered per half |
|---|---|---|---|---|
| fl | enen, itit, zhzh | 18 each | 18 each | 15 |
| tv | enen, itit | 36 each | 36 each | 30 |
| tv | zhzh | 0 | 0 | 30 |
| cv | enen, itit | 18 each | 18 each | 15 |
| cv | zhzh | 0 | 0 | 15 |
| xf | enit, enzh, iten, itzh, zhen, zhit | 22 each | 22 each | 18 |
| xt | enit, iten, zhen, zhit | 22 each | 22 each | 18 |
| xt | enzh, itzh | 0 | 0 | 18 |
| n1 to n4 | zh, en, it | 8 each | 8 each | 20 per kind (7, 7, 6) |

Short slices (no passage; nothing drafted from another language or split to fill them): `tv zhzh`, `cv zhzh`, `xt enzh`, `xt itzh`, each in DEV and TEST. The reading they lead to, known before any draft: with every other slice full, the cells `zh->zh` (15 answerable items per half, from `fl` only), `en->zh` and `it->zh` (18 per half, from `xf` only) stay below 30, and the whole set at most 790 items, below 900. So `G3-3 draft` and `G3-3` will read `FAIL (...)` naming these; plan 11-07 writes `not read (cell below 30)` for those cells, and the pooled sets (`all`, `same`, `cross`, each question language) are still read. The category `multi_step_calc` holds 30 registered items per half (en and it), exactly its floor: any item lost to the checks or the review leaves it short too.

### Estimate and route check

Price file: `prices-11-06.md` (page prices equal the planning prices). Estimate of step OS-06-1: $25.19 upper bound (956 draft and 192 redraft requests on `claude-sonnet-5-5`, 185 spot-check reads on `claude-opus-5-5`, the provider check), under the cap `golden-draft` of $30.00. The driver's own reservation for the draft batch, by the local token count, is $11.06.

Route check (`env-present MYRAG_EVAL_ANTHROPIC_KEY`, presence and the guard of rule V-16): ok.

## Task 2 (prepared ahead)

reviewer named: yes [owner 2026-12-05T12:05, relayed by the orchestrator]

Reviewer role: the owner (decision 6 (a): reads Italian and English). No name is written in any file.

Review pack (`golden_draft.py pack`, no model called), built from the checked draft whose hash is recorded above: `pack-reviewer.csv`, 330 rows (decision 8 plus one tenth), with `pack-README.txt` beside it, in the private bucket `eval-artifacts`, folder `review`. Rows per type: cv 61, tv 54, xf 44, fl 35, n2 32, xt 29, n3 26, n1 25, n4 24. Every computed-value item and every refusal of kinds 2 and 3 that the reviewer can read is in the pack. Decision 7 (b): 342 draft items with a Chinese side have no human reader and stay machine-checked only (marker `m`); 555 items are readable by the reviewer. Shown to the owner with the pack: `G3-4: FAIL (tv, xt)`.

owner on the review (2026-12-05T21:43, typed in this session): no human reviewer is available, the owner cannot review the pack, and the owner chose option 1: replace the human review of rule G3-5 with a machine read of every item by `claude-opus-5-5`. This needs an amendment of `11-GATES.md` (rule G3-5) registered by the orchestrator; no session edits the gates.

owner on the machine review (2026-12-05T21:46, typed in this session): the reader is `claude-fable-5-2` instead of `claude-opus-5-5`, and the cap of that step is raised to $35.00 (option A). The owner also asked that every Claude call use the owner's own free API credit (the key of `MYRAG_EVAL_ANTHROPIC_KEY` is the owner's; which account it bills is checked by the owner in the Claude Console). Relayed to the orchestrator for the amendment.

The review pack of 330 rows is not used; no mark was returned and none is counted (gate amendment 2).

decision 4 (golden-machine-review): approved [owner 2026-12-05T21:46, typed in the session of plan 11-06: option A, reader claude-fable-5-2, cap $35.00 for the machine review; 11-CONTEXT A-20]

## Task 2: machine review (step OS-06-2), part A

anthropic route (OS-06-2): direct API, claude-fable-5-2

Driver: `eval-finance/golden_draft.py` on `ops/orchestrator-briefs` (9b366548), subcommand `machine-read`: one request per item of the checked draft (897), the spot-check request of its second round with `model` `claude-fable-5-2`, `max_tokens` 800 and `output_config.effort` `medium`; usage file `usage-machine-read.jsonl`.

Estimate (`prices-11-06.md`): $26.98 for the first batch and the provider check (input 3,154,924 tokens, twice the local count; output 717,600, 897 × 800), under the cap `golden-machine-review` of $35.00. Output bound: the largest spot-check reply (Opus, no effort level) was 669 output tokens; none of the 145 spot-check reads went above 800. Requests cut at 800 go to the one second pass with `max_tokens` 2,000, within the cap.

Route check (`env-present MYRAG_EVAL_ANTHROPIC_KEY`): ok. `MYRAG_EVAL_ANTHROPIC_KEY: set`.

What the read decides: only an item judged `ok` is frozen; an item judged `error` or left without a verdict is dropped; nothing is rewritten or added; a cell below 30 items is not read by plan 11-07. Known before the read: `G3-4: FAIL (tv, xt)`. No person will have read the set (`no human review`).

## Task 2, part B

owner started OS-06-2: 2026-12-05T22:53
owner word OS-06-2: start golden machine review

The owner repeated the word with the cap at 22:54 in this session ("start golden machine review，上限 $35"). Preflight: `ok preflight` at 2026-12-05T22:54 (head b8131f415b85a1f9f97a53cc34369527220e5f94). Provider check: `claude-fable-5-2` answered (HTTP 200).

Batches (direct API, Message Batches, `claude-fable-5-2`): machine read, 897 requests (submitted 22:54); 893 replies validated, 4 cut at `max_tokens` 800 (pending). Second pass: the 4 pending requests, `max_tokens` 2,000 (submitted 22:57); all 4 gave a verdict. No request errored, expired or was cancelled; none was refused; none was left out by the cap.

actual OS-06-2: $12.12
machine review spend: $12.12

machine-read items: 897
machine-read file sha256: 5fe5905e89d9ef6fb5861ef930107808c80b4af1ec23d39753535b828d506384
machine-read ok: 808
machine-read error: 89
machine-read none: 0

| type | ok | error | none |
|---|---|---|---|
| fl | 103 | 5 | 0 |
| tv | 115 | 20 | 0 |
| cv | 48 | 13 | 0 |
| xf | 245 | 10 | 0 |
| xt | 129 | 37 | 0 |
| n1 | 44 | 0 | 0 |
| n2 | 45 | 3 | 0 |
| n3 | 37 | 1 | 0 |
| n4 | 42 | 0 | 0 |

Items without a verdict, by reason kind: none (0).

G3-5 rejection: high (cv, tv, xt)

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

No person read golden v1. The drafter (`claude-sonnet-5-5`) and the reader (`claude-fable-5-2`) are models of one vendor, so the set has no independent check. Plan 11-07 writes the line above under every table that reads v1. The 89 items judged `error` are dropped at the freeze; nothing is rewritten or added.

G3-5: PASS

review recorded

## Task 1, part B

owner started OS-06-1: 2026-12-05T12:13
owner word OS-06-1: start golden draft

Preflight: `ok preflight` at 2026-12-05T12:13 (head 1b04417893d5bd63374c99f5d39a48d827ac4ae9), saved privately and in the bucket. Provider check: both models answered (HTTP 200).

Batches (all on the direct API, Message Batches; every request succeeded, none errored, expired or was cancelled): draft 956 requests on `claude-sonnet-5-5` (submitted 12:14, ended and read by 12:17); spot check round 1, 95 reads on `claude-opus-5-5` (12:18); redraft 564 requests on `claude-sonnet-5-5` (12:22); spot check round 2, 50 reads on `claude-opus-5-5` (12:25). Batch ids, request files and replies are private (`PRIV/golden`) and in the bucket under `golden/11-06/`.

Redraft (one pass, `redraft --types cv,fl,n3,tv,xt,xf,n4`): whole types `cv`, `fl`, `n3`, `tv`, `xt` (spot-check error rate above 10% in round 1: `tv` 4 of 10, `xt` 4 of 10, `cv` 3 of 10, `fl` 3 of 10, `n3` 2 of 10); missing items only for `xf` (cell it->zh) and `n4`. Before the redraft, three driver faults the round-1 reasons showed were fixed (see the summary, "Deviations"): the number reader joined numbers across spaces, so a computed operand could take the wrong decimal mark; the spot-check reader's source window could be cut before the quote; and refusal kinds 2 and 3 now require a year at least four years outside the group's fiscal years, since annual reports restate prior years. The redraft prompts also ask table questions to name the table, the measure, the period and the unit.

actual OS-06-1: $4.50
golden spend: $4.50

draft items: 897
draft file sha256: cabf1b30d3680f5c67c2f5cf59eab6447ef646dda43eae81cf389aabe0bcc405

Kept items of the checked draft per type, cell and half:

| type | cell | DEV | TEST |
|---|---|---|---|
| fl | enen | 18 | 18 |
| fl | itit | 18 | 18 |
| fl | zhzh | 18 | 18 |
| tv | enen | 36 | 35 |
| tv | itit | 30 | 34 |
| cv | enen | 16 | 15 |
| cv | itit | 15 | 15 |
| xf | enit | 22 | 22 |
| xf | enzh | 21 | 22 |
| xf | iten | 22 | 22 |
| xf | itzh | 18 | 19 |
| xf | zhen | 22 | 22 |
| xf | zhit | 22 | 21 |
| xt | enit | 22 | 21 |
| xt | iten | 21 | 22 |
| xt | zhen | 20 | 20 |
| xt | zhit | 18 | 22 |
| n1 | en | 7 | 7 |
| n1 | it | 7 | 8 |
| n1 | zh | 8 | 7 |
| n2 | en | 8 | 8 |
| n2 | it | 8 | 8 |
| n2 | zh | 8 | 8 |
| n3 | en | 7 | 8 |
| n3 | it | 7 | 4 |
| n3 | zh | 6 | 6 |
| n4 | en | 8 | 6 |
| n4 | it | 6 | 6 |
| n4 | zh | 8 | 8 |

Kept per type: fl 108, tv 135, cv 61, xf 255, xt 166, n1 44, n2 48, n3 38, n4 42; DEV 447, TEST 450.

Dropped, by reason kind (items the checked draft does not hold): at build, draft: operand 24, value 13; redraft: value 11, format 7, operand 3. At the checks: duplicate 18, quote 12, language 11, refusal 9, value 4. The first-draft items of the five redrafted types were replaced, not counted here. No request was dropped as `refusal`, `cut`, `errored`, `expired` or `canceled`.

G3-1: PASS
G3-2: PASS
G3-8: PASS
G3-3 draft: FAIL (dev cell zh->zh: 18 of 30; dev cell en->zh: 21 of 30; dev cell it->zh: 18 of 30; test cell zh->zh: 18 of 30; test cell en->zh: 22 of 30; test cell it->zh: 19 of 30)
G3-4: FAIL (tv, xt)

Spot check, last round per type (errors of reads): `fl` 0 of 10 (round 2), `tv` 2 of 10 (round 2), `cv` 0 of 10 (round 2), `xf` 0 of 15, `xt` 6 of 10 (round 2), `n1` 0 of 10, `n2` 1 of 10, `n3` 1 of 10 (round 2), `n4` 0 of 10. The `xt` and `tv` errors are mostly table questions that do not name one table among several alike, and answers that read a unit or a sign the table does not state. No second redraft follows (rule G3-4); the line is shown to the owner with the review pack.

draft complete
machine checks recorded

## Task 3: freeze v1

Script: `eval-finance/golden_freeze.py` on `ops/orchestrator-briefs` (8d7457ff). Inputs: the checked draft (`draft file sha256` above) and the machine-read file (`machine-read file sha256` above); no returned mark exists and none is read. Candidates: the 808 items read `ok`. Trim: seed 42 over draft ids, registered count per type, cell and half (refusals 7, 7 and 6 per kind and half, the language with 6 rotating zh, en, it over kinds and halves). Where fewer candidates stood than the count, all were kept; nothing was added or rewritten.

Dropped: cv judged error 13; fl judged error 5; fl trimmed 13; n1 trimmed 4; n2 judged error 3; n2 trimmed 5; n3 judged error 1; n3 trimmed 2; n4 trimmed 4; tv judged error 20; tv trimmed 2; xf judged error 10; xf trimmed 30; xt judged error 37; xt trimmed 7.

Frozen counts per type, cell and half:

| type | cell | DEV | TEST |
|---|---|---|---|
| fl | enen | 15 | 15 |
| fl | itit | 15 | 15 |
| fl | zhzh | 15 | 15 |
| tv | enen | 29 | 30 |
| tv | itit | 24 | 30 |
| cv | enen | 14 | 14 |
| cv | itit | 10 | 10 |
| xf | enit | 18 | 18 |
| xf | enzh | 18 | 18 |
| xf | iten | 18 | 18 |
| xf | itzh | 17 | 18 |
| xf | zhen | 18 | 18 |
| xf | zhit | 18 | 18 |
| xt | enit | 15 | 18 |
| xt | iten | 17 | 18 |
| xt | zhen | 11 | 17 |
| xt | zhit | 8 | 18 |
| n1 | en | 7 | 6 |
| n1 | it | 7 | 7 |
| n1 | zh | 6 | 7 |
| n2 | en | 7 | 7 |
| n2 | it | 6 | 7 |
| n2 | zh | 7 | 6 |
| n3 | en | 6 | 7 |
| n3 | it | 7 | 4 |
| n3 | zh | 5 | 6 |
| n4 | en | 7 | 6 |
| n4 | it | 6 | 6 |
| n4 | zh | 6 | 7 |

Per type: fl 90, tv 113, cv 48, xf 215, xt 122, n1 40, n2 40, n3 35, n4 38.

G3-3: FAIL (dev category multi_step_calc: 24 of 30; dev cell zh->zh: 15 of 30; dev cell zh->en: 29 of 30; dev cell zh->it: 26 of 30; dev cell en->zh: 18 of 30; dev cell it->zh: 17 of 30; test category multi_step_calc: 24 of 30; test cell zh->zh: 15 of 30; test cell en->zh: 18 of 30; test cell it->zh: 18 of 30; 741 items, outside 900 to 1000)

The set is frozen as it is; nothing is padded and no count is moved between cells. Short slices: the cells zh->zh, en->zh and it->zh in both halves (no Chinese tables in DEV and TEST, known before the draft), zh->en and zh->it in DEV (cross-lingual table items the machine read judged in error), and the category multi_step_calc in both halves (24 of 30). Plan 11-07 writes `not read (cell below 30): <cell>` for each short cell; the pooled sets (`all`, `same`, `cross`, each question language) still carry the reading.

G3-8: PASS

sha256: 5a8a9d4f0453f7fa39856fc325a0cef377bce1836767596d63979c4ab88257e0
dev file sha256: e3133fb0039bbc1c97600017feee9e3c1b18553d96435764171919712f9a8b31
test file sha256: fe437cf822d23d561ddca6bb5dfbd02314bef8fadcbd312b9fd583ffd7b83989
dev items: 357
test items: 384
items approved by a reader: 0
manifest sha256: 84d0b7803f42e5bf091da2987a5f4eea207cdaedf0828922ffb93347f7a48f4a
kept by hash split: 741 of 741

G3-7: PASS
G3-6: PASS

Spend: golden spend $4.50 (cap `golden-draft`, step OS-06-1) and machine review spend $12.12 (cap `golden-machine-review`, step OS-06-2), both unchanged above; $16.62 in all.

Every frozen item carries the marker `m`: no person read golden v1 (`golden v1 review` above), and every table that reads it says so. `review_status` is `approved` on every item as the contract's admission field only; `provenance` stays `claude_draft`; `native_review` is unset.

Rejection reading of task 2, repeated for the owner: `G3-5 rejection: high (cv, tv, xt)`: the machine read judged more than 10% of the computed-value, table-value and cross-lingual table items in error; those items were dropped, and the kept items of these types are the ones the reader judged right).

Version: v1.

golden v1 frozen
