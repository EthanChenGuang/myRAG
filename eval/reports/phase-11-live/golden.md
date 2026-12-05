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

## Task 1, part B

owner started OS-06-1: 2026-12-05T12:13
owner word OS-06-1: start golden draft

Preflight: `ok preflight` at 2026-12-05T12:13 (head 1b04417893d5bd63374c99f5d39a48d827ac4ae9), saved privately and in the bucket. Provider check: both models answered (HTTP 200).

batch in progress (OS-06-1): draft, submitted 2026-12-05T12:14
