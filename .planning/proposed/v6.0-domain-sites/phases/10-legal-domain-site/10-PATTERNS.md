# Phase 10: Legal Domain Site - Pattern Map (v2)

**Mapped:** 2026-11-28
**Branch read:** `plan/legal-phase10-v2`; medical precedent read with `git show origin/plan/v6-domain-tuning:<path>`
**File kinds analysed:** 9 (record files, gate groups, phase configuration files, terminology import, identifier / attribute / rule files, command lines and ledger, fine-tune bundle and config, plan files, owner steps)
**Analogs found:** 9 / 9

This phase adds no product code. Every "file" below is a plan, gate or record document, a configuration file in the phase directory that an eval tool reads through a flag, or a scratch or tenant file kept outside the repository. Nothing was run to produce this map: code and documents were read only.

All examples of product formats use invented neutral nouns. The tenant's real values are never written in the repository (D-03, D-04, D-24).

## File Classification

| New file (kind) | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `eval/reports/phase-10-live/<record>.md` (resource register, terminology, public probes, fine-tune, arms on the site, configuration, scorecard) | record | batch, write-once per task | `10-07-PLAN.md` record conventions for `baseline-eval.md`; `eval/reports/phase-04.2-live/README.md`; medical `08.1-01-PLAN.md` verify lines | exact |
| New groups in `10-GATES.md` | config (pre-registration) | registered before run | `10-GATES.md` G1 to G4; medical `08.1-GATES.md` (GM1 to GM6, GS) | exact |
| `configs/gate-population.legal.json` | config | read by flag | medical `configs/gate-population.medical.json`; `eval/config/gate-population.json` | exact (byte-identical content) |
| `configs/l*-<arm>.json` (one per arm) | config | read by flag and by the operator | medical `configs/m0-default.json`, `m4v-voyage-rerank-ts.json`, `m5l-local-terms.json` | exact |
| `configs/dev-arms-plan.json`, `configs/scorecard-plan.json` | config (registered plan) | hashed, validated | medical `configs/dev-ladder-plan.json`; contract `RegressionPlan` | exact |
| `configs/noise.legal.json` (only if the owner registers a wider band, D-56) | config | read by flag | `eval/config/noise.json` | exact |
| `configs/*-arms.json` (`phase_compare` schema 3 spec) | config | read by flag | contract `ArmComparisonSpec` in `eval/src/rag_eval/phase_compare.py:2656-2702` | role-match (no committed schema 3 spec was read) |
| Terminology import file (outside the repository) | tenant data | HTTP import, dry run then apply | `src/lib/rag/terminology/csv.ts`; route `src/app/api/rag/admin/terminology/import/route.ts` | exact |
| Identifier patterns (outside the repository) | tenant data | one HTTP call per pattern | `src/app/api/rag/admin/identifier-patterns/route.ts`; `eval/fixtures/identifier-patterns.json` | exact |
| Attribute schema and attribute import file (outside the repository) | tenant data | HTTP per definition; JSON Lines import | `src/app/api/rag/admin/attribute-schema/route.ts`; `src/lib/rag/ingest/attributes/cli.ts`; contract sample `AttributeImportRow` | exact |
| Section rule set file (outside the repository) | tenant data | CLI import, report first | `src/lib/rag/ingest/rules/cli.ts`; contract sample `TenantRulesFile:full` | exact |
| Scratch command sequences (harness, `runner score`, `ship_check`, ledger append) | utility | request-response, then batch scoring | `10-RESEARCH.md` Finding 6.7; the tools' own argument parsers | exact |
| Fine-tune TRAIN bundle manifest and scratch `--config` file | config | file I/O | `eval/src/rag_eval/finetune/bundle.py`, `config.py`; `eval/config/finetune.json`; contract `DatasetManifest` | exact |
| `10-08-PLAN.md` onward | plan | — | `10-07-PLAN.md` | exact |
| Owner steps and decisions (additions to `.planning/research/legal/OWNER-STEPS.md`) | document | — | the same file, Parts 1 to 3 | exact |

## Pattern Assignments

### 1. Record files under `eval/reports/phase-10-live/`

**Analogs:** `10-07-PLAN.md` (how a record is created, grown and checked), `eval/reports/phase-04.2-live/README.md` (wording of a live record), medical `08.1-01-PLAN.md` lines 92, 112, 132.

The directory does not exist yet (plan 10-01 creates it). Existing owners, from `10-PLAN-INDEX.md:36`: `README.md` and `operations.md` (10-01), `corpus.md` (10-02), `exp1.md` (10-03), `site.md` (10-04), `baseline-ingest.md` (10-05), `golden.md` (10-06), `baseline-eval.md` (10-07). `10-RESEARCH.md` Finding 6.8 already names two new ones: `configuration.md` (D-44) and `scorecard.md`. Suggested names for the rest, one owner plan each: `resources.md` (the D-23 register), `terminology.md`, `public-probes.md`, `finetune.md`, `site-arms.md`.

**Rule: one file, one owner plan.** A record touched by two plans needs a dependency path between them (`10-PLAN-INDEX.md:3`, `:36`).

**Opening lines** (copy the shape of `eval/reports/phase-04.2-live/README.md:1-5`):

```markdown
# Phase 4.2 live verification (plan 04.2-33)

Date: 2026-11-27. Branch `exec/04.2-33`, on top of `exec/04.2-32` (all Phase 4.2 gates pass in both fixture modes).
This report holds counts, names and status values only: no query, answer, document text or identifier from any live project.
```

Then one `## Task N: <title> — <state>` section per task, with what ran, what was not done and why.

**Line markers.** Every task ends by writing one fixed line that the task's `<automated>` check greps. The markers in use (plan and line of the check):

| Marker kind | Exact text or regex | Where |
|---|---|---|
| Registration | `registered before run` | 10-03:77, 10-07:83 |
| Task done | `<thing> recorded` (`exp1 recorded`, `corpus recorded`, `baseline ingest recorded`, `review recorded`, `failure report recorded`, `owner checkpoint recorded`) | 10-02:142, 10-03:115, 10-05:121, 10-06:107, 10-07:124, 10-07:148 |
| Gate verdict | `grep -Eq 'G2-3: (PASS\|FAIL)'`; with a third value: `'G3-5: (PASS\|FAIL\|not met: no human review)'` | 10-05:121, 10-06:107 |
| Rule reading with fixed words | `grep -Eq 'G1-5: (follow-up plan\|dropped)'`; `'capability A: (confirmed\|not confirmed by the baseline)'` | 10-03:115, 10-07:124 |
| Spend inside a cap | `grep -Eq 'exp2 spend: \$[0-2]\.[0-9]+\|exp2 spend: \$3\.00'` (the regex encodes the cap) | 10-07:103 |
| Counts | `grep -Eq 'answerable kept: [0-9]+'` | 10-03:96 |
| Hash | `grep -Eq 'sha256: [0-9a-f]{64}'` | 10-06:128 |
| Owner decision | `decision 3: (a)` in `README.md`; medical form `grep -q "^decision $d: "` over a list of ids | 10-01:79; medical 08.1-01:92 |
| Registered hash by prefix | `grep -q 'a33b7fd45c2f519f' …README.md` (first 16 hex of the plan's canonical hash) | medical 08.1-01:132 |
| Equality statement | `m0-default equals incumbent: yes` | medical 08.1-01:132 |
| Not run | the words `not run (cap)`, `not run (owner decision <id>)`, `not applicable: <reason>` | `10-GATES.md:16`; medical GM4-3, GM5-1 |

**Checks every recording task appends** (copy from `10-07-PLAN.md:83` and `:148`):

```bash
git diff --quiet HEAD -- .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-GATES.md
test -z "$(git ls-files eval/golden/private)"
test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests)"
```

v2 plans that register configuration files extend the first check to the `configs/` directory, as the medical plan does (`08.1-01-PLAN.md:132`): `git diff --quiet HEAD -- <phase dir>/10-GATES.md <phase dir>/configs`.

One caution for the scorecard plan: it appends to `eval/decisions/test-split-ledger.jsonl`, which is not under any path of the product-path check above, so that check still passes. The ledger file must be listed in that plan's `files_modified`.

**Operations log line** (`operations.md`, D-02): time, method, endpoint kind, purpose, HTTP status; the project reference shown as the first 8 hex characters of its SHA-256. The check that neither off-limits reference appears: `! grep -Eq 'ppvywaxrycaxrtrrditl|fsgaeysipkukqoocgzbx' eval/reports/phase-10-live/operations.md` (10-01:98).

**Resource register row (D-23).** No committed analog table exists; the row's fields are fixed by D-23 and by GP-2 of `.planning/research/legal/BENCHMARKS.md:388`: source page, licence wording, date read, language, size, access route, cost, admitted uses (`eval`, `train`, `serve`, each yes or no), SHA-256 of each file taken. The rows the research supports are listed in `BENCHMARKS.md:423-437` and `TERMINOLOGY.md:21-160`. A resource that is not admitted keeps its row with "not used" and the reason (D-22).

---

### 2. Gate groups to add to `10-GATES.md`

**Analogs:** `10-GATES.md` (63 lines), medical `08.1-GATES.md`.

**Header paragraph** (`10-GATES.md:3`): names the branch, says the file was registered and pushed before any run, cites D-13 and the Phase 4.2 D-37 pattern, and ends "A failed rule is recorded as failed; nothing is tuned toward a pass." A v2 section adds its own sentence of the same shape with its own branch and date, because G1 to G4 stay as registered.

**Common definitions** (`10-GATES.md:5-9`), reused unchanged by new groups:

```markdown
- Paired difference: per-question metric of an arm minus that of the reference arm, mean over questions, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128.
- "Shown better": the interval's lower bound is above 0. "Shown worse": the upper bound is below 0. Otherwise "no difference shown".
```

The medical file adds definitions that Legal v2 also needs (`08.1-GATES.md`, "Common definitions"): **Noise band** tied to a commit ("`floor` of `eval/config/noise.json` at the commit recorded by plan …"), **Reference arm** as a file path, **Arms** as the files under `configs/` "registered by `configs/<plan>.json` (canonical SHA-256 `<64 hex>`)" with "A run checks the canonical hash before it starts", and **Gated slice** ("overall, and each category and language slice with at least 30 items").

**Group shape** (`10-GATES.md:11-22`):

```markdown
## G1. In-memory first experiment (plan 10-03)

| Rule | Criterion |
|------|-----------|
| G1-1 inputs | Questions come only from TRAIN groups of the manifest; the script asserts it per question and aborts otherwise. … |
| G1-2 spend | Total paid spend at most $1.00, counted by the script before each call; the call that would cross the cap is refused and the arm is recorded "not run (cap)" |

Expectation written in advance: with about 120 answerable questions, differences under about 8 points of Recall@10 will read "no difference shown". That outcome is valid and is not a reason to add questions after seeing results.
```

Conventions to copy:

- Heading `## G<n>. <title> (plan 10-NN)`; rule id `G<n>-<m>` followed by a one- or two-word label; one criterion sentence that a script or a grep can decide.
- Every group has an inputs rule, a spend rule with a dollar cap and the refusal wording, and a reading rule that uses only the three fixed readings.
- An "Expectation written in advance" paragraph after the table.
- A fallback paragraph for a missing human input (`10-GATES.md:46`: "Without a human reviewer … G3-5 is recorded as "not met: no human review" …").
- The closing line (`10-GATES.md:63`): "Not decided by these gates: any activation, any default, any site setting."

**Arm ladder table** (medical GM4): a first table `Arm | File | Adds to the previous rung`, then the rule table. Rules worth copying by name: GM4-1 "order and validity" (a run is valid only if its manifest shows the registered configuration and its traces show the added stage as served), GM4-3 "third party" (an arm runs only if an owner decision allows the vendor), GM4-6 "selection rule" (ordered steps a, b, c with a tie-break), GM4-8 spend, GM4-9 "no activation", GM1-9 "restore" (the deployment's environment equals the values recorded at the start of the plan).

**Scorecard registration table** (medical GS): `Item | Registered value` with rows Default arm, Candidate, Reported arm, Population, Target metric, Seed and resamples, Rules, Reads. Legal has two gating references (D-43), a vocabulary table (corpus split against tool split, `10-RESEARCH.md` Finding 6.2), a composition rule (D-56) and `recall_at_10` with `mrr` reported (D-57).

**Group ids already proposed by the research** (text ready to adapt): `GP-1` to `GP-13` for public sets (`BENCHMARKS.md:381-404`), `G-FT-1` to `G-FT-11` for fine-tuning (`MODELS.md:397-415`), and the terminology selection rules 1 to 12 (`TERMINOLOGY.md:307-345`), which have no group id yet. The planner should pick one id scheme: the existing file uses `G<digit>`; the research uses `GP` and `G-FT`; the medical file uses `GM<digit>` and `GS`. Ids G1 to G4 are taken.

---

### 3. Phase-directory configuration files (`configs/`)

**Analog directory:** `origin/plan/v6-domain-tuning:.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/configs/` (15 files: `dev-ladder-plan.json`, `dev-ladder-plan-ts.json`, `gate-population.medical.json`, `m0-default.json`, `m1-v2-dense.json`, `m2-lexical.json`, `m3-bm25.json`, `m4l-…`, `m4v-…`, `m5l-…`, `m5v-…`, each rerank and terminology arm also as `-ts`). Recommended legal layout: `10-RESEARCH.md:573-589`.

#### 3a. Gate-population file

Medical file, whole content:

```json
{
  "min_items": 100,
  "mode": "real",
  "provenances": [
    "production",
    "human",
    "historical"
  ]
}
```

It differs from `eval/config/gate-population.json:1-9` only in `"mode"` (`legacy` there). Contract: `GatePopulationConfig` in `rag-sidecar/src/rag_sidecar/contracts/feedback_loop.py:637-642` (`mode: Literal["legacy", "real"]`, `provenances` from `RealProvenance` at line 99, `min_items >= 1`). Supplied by flag: `runner score --gate-population` (`eval/src/rag_eval/runner.py:213-219`) and `ship_check --gate-population` (`eval/src/rag_eval/ship_check.py:180`).

#### 3b. Run configuration per arm

Medical `m0-default.json`, whole content (Reference A copies it with a new `name`; `10-RESEARCH.md` Finding 1.3 states it equals the 19 `SHIPPED_DEFAULTS` of `eval/src/rag_eval/regression.py:119-139` plus `RAG_BEHAVIOR_MODE=strict`):

```json
{
  "env": {
    "RAG_BEHAVIOR_MODE": "strict",
    "RAG_CITATIONS": "false",
    "RAG_CONTEXT_COMPRESSION": "false",
    "RAG_CONTEXT_EDGE_ORDER": "false",
    "RAG_CONTEXT_TAGGING": "false",
    "RAG_EMBEDDING_PROFILES": "off",
    "RAG_GROUNDEDNESS": "false",
    "RAG_HNSW_ITERATIVE_SCAN": "off",
    "RAG_INGEST_PIPELINE": "legacy",
    "RAG_INJECTION_CHECK": "off",
    "RAG_LEXICAL_SEARCH": "false",
    "RAG_LEXICAL_TRANSLATION": "false",
    "RAG_PARENT_CHILD": "false",
    "RAG_PIPELINE": "legacy",
    "RAG_QUERY_FRAMEWORK": "llamaindex",
    "RAG_QUERY_HYDE": "false",
    "RAG_QUERY_LAYER": "false",
    "RAG_REFUSAL_FLOOR": "similarity",
    "RAG_REFUSAL_THRESHOLD": "false",
    "RAG_RERANKER": "none"
  },
  "name": "m0-default",
  "overrides": {}
}
```

An arm with a hosted reranker (medical `m4v-voyage-rerank-ts.json`) adds, among others: `"RAG_PIPELINE": "v2"`, `"RAG_LEXICAL_SEARCH": "true"`, `"RAG_LEXICAL_SCORING": "ts_rank_cd"`, `"RAG_RERANKER": "voyage"`, `"RAG_RERANK_TIER_CHAT": "quality"`, the language values (`RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_QUERY_TRANSLATE`, `RAG_DOC_TRANSLATION`), and `"overrides": { "rerank_model": "rerank-3" }`. A terminology arm (`m5l-local-terms.json`) adds `"RAG_TERMINOLOGY": "true"`, `"RAG_TERMINOLOGY_DENSE": "false"`, the BM25 pair and `"RAG_RERANK_LOCAL_STATS": "pool"`.

Conventions and contracts:

- Three keys only, sorted, 2-space indent: `env`, `name`, `overrides`. Contract `RegressionRunConfig` (`rag-sidecar/src/rag_sidecar/contracts/release.py:62-65`).
- Write `"overrides": {}`, not `null`. The files under `eval/config/runs/` use `null` (for example `eval/config/runs/sec-recommended.json`), which the harness loader accepts (`eval/harness/run-config.mts:22`, `:250`), but the plan contract types `overrides` as a dict, so a `null` there should fail validation of the plan file (read from the type, not run).
- The harness loader allows only these top-level keys: `name`, `env`, `overrides`, `chunking_profiles`, `generator_model`, `entry_profile`, `selected_model` (`eval/harness/run-config.mts:224`), and checks `env` names and values against its own list (`:280-302`).
- **A live run refuses a non-empty `env`** (`eval/harness/run-smoke.mts:201-203`). The registered file keeps `env` as the record of what the deployment must carry; the harness is given a scratch copy with `"env": {}` (`10-RESEARCH.md:481`, `:502`). The proof of what ran is `effective_config.rag_env` and `rag_prompt_sha256` in the traces (D-59).
- A variable that an arm does not set is left out of `env`, never written as an empty string: the trace lists only set variables (`10-RESEARCH.md` Finding 2.2).

#### 3c. Registered plan file

Medical `dev-ladder-plan.json`, head:

```json
{
  "schema_version": 1,
  "stage": "a",
  "split": "dev",
  "primary_metric": "recall_at_10+correct_refusal_rate",
  "configs": [
    { "name": "m0-default", "env": { "…": "…" }, "overrides": {} },
    { "name": "m1-v2-dense", "env": { "…": "…" }, "overrides": {} }
  ],
```

Contract `RegressionPlan`, `rag-sidecar/src/rag_sidecar/contracts/release.py:68-102`. Required fields: `schema_version` (1), `stage` (`a` or `b`), `split` (`dev` or `test`), `primary_metric`, `configs` (at least one, each a full copy of its arm's file content), `incumbent_config` (must name one of the configs, `:92-93`), `gated_slice_prefixes` (at least one, no repeats), `alpha` (default 0.05), `min_gate_n` (default 10), `test_split_budget`, `created_at`. A dev-split plan must have `test_split_budget: 0` (`:94-95`).

Registration hash, `release.py:98-102`:

```python
    def canonical_json(self) -> str:
        return json.dumps(self.model_dump(mode="json"), sort_keys=True, separators=(",", ":"), ensure_ascii=False)

    def canonical_sha256(self) -> str:
        return hashlib.sha256(self.canonical_json().encode("utf-8")).hexdigest()
```

The hash is computed by a scratch step that imports the contract and edits nothing; the 64 hex go into `10-GATES.md` and the first 16 into the record (section 1). One config hashes the same way (`config_sha256`, `eval/src/rag_eval/regression.py:258-260`).

**Open point for the planner.** Two documents name different plan hashes for the ledger: medical `08.1-GATES.md` GS and `DOMAIN-SCORECARD.md` S-6 use "the SHA-256 of the registration file" (the gates file); `10-RESEARCH.md` Finding 6.8 uses the plan file's canonical hash. The ledger contract only requires 64 lower-case hex. Register one of the two in `10-GATES.md` before the run and use it in every ledger line.

#### 3d. Noise file

`eval/config/noise.json`, whole content: `"floor": 0.02`, `"k": 3`, `"schema_version": 1`, `gated_slice_prefixes` (seven entries) and `metrics` with nine names and directions (`recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate`, `all_evidence_recall_at_5`, `all_evidence_recall_at_10`, `subq_coverage_at_5`, `subq_coverage_at_10`). A per-site copy changes only `floor`, is passed with `ship_check --noise <path>` (`eval/src/rag_eval/ship_check.py:179`) and is registered with its SHA-256 before any run (D-56). `--target` must be a key of `metrics`. Without the owner's decision no copy is made and the committed file is named by its commit.

#### 3e. `phase_compare` schema 3 spec (DEV arm tables)

Contract `ArmComparisonSpec`, `eval/src/rag_eval/phase_compare.py:2678-2685`: `schema_version` (3), `phase` (digits, for example `"10"`), `noise` (path), `live_checks` (pattern `^\d{2}(\.\d+)*-\d{2,3}$`, for example `"10-12"`), `item_groups` (name → regex on item id), `arms`, `notes`. Each arm (`:2656-2666`): `name` (`^[a-z][a-z0-9_]{0,63}$`), `switch` (one `RAG_*` name), `off`, `on` (different values), `side`, `judged` (at least one slice), `description`. The `--runs` file maps each arm to two report paths (`10-RESEARCH.md:597-600`):

```json
{ "arm_one": { "off": "eval/golden/private/<site>/runs/<off arm>/report.json",
               "on":  "eval/golden/private/<site>/runs/<on arm>/report.json" } }
```

---

### 4. Terminology import file

**Analogs:** `src/lib/rag/terminology/csv.ts`, `src/lib/rag/terminology/import.ts`, `src/lib/rag/terminology/validate.ts`, `src/app/api/rag/admin/terminology/import/route.ts`, `src/app/api/rag/admin/terminology/_lib.ts`.

**Header, exact** (`csv.ts:4-14`; checked by string equality at `csv.ts:194`):

```
canonical,variants,language,kind,mode,enabled,note,source_language,target_language
```

**One neutral example row:**

```
term alpha beta,termalpha|alpha beta,it,synonym,one_way,true,src=sample;v=1;id=0001;rules=1,,
```

Format rules: UTF-8 with or without BOM, CRLF or LF, RFC 4180 quoting (`csv.ts:181-183`); `variants` joined by `|` (`csv.ts:47`, `:154`); `kind` one of `synonym`, `abbreviation`, `alias`, `identifier`, `translation`, `misspelling` (`csv.ts:45`); `mode` `one_way` or `equivalent`, empty means `one_way` (`csv.ts:46`, `:160`); `enabled` empty means true (`csv.ts:162-172`); the last two columns stay empty (D-26: no translation pair). A cell that starts with `=`, `+`, `-`, `@` is written with one leading quote (`csv.ts:48-61`).

**Limits:** file 1 MB and 5,000 data rows (`csv.ts:16-17`); request body 1.5 MB (`_lib.ts:22`); 16 variants per entry and 64 characters per term (`validate.ts:22-23`). Entries per layer, note length and the one-entry-per-key rule are SQL-side and listed with their migration lines in `TERMINOLOGY.md:180-191`. A source with more than 5,000 sets is imported in several `merge` files.

**Request body** (`_lib.ts:84-104`, strict: an unknown field is refused):

```json
{ "layer": "workspace", "organization_id": "<organisation uuid>", "mode": "merge", "format": "csv", "csv": "<file text>", "dry_run": true }
```

`layer` is `shared` or `workspace` (`_lib.ts:54`); `mode` is `merge` or `replace`; `dry_run` defaults to true; an apply needs `"dry_run": false` and `"expected_version": <the version the dry run saw>` (`_lib.ts:101-103`).

**Route flow to copy into the plan's action** (`import/route.ts:11-60`): `POST /api/rag/admin/terminology/import`, admin guard `checkAdmin` (line 12), dry run returns `{ report }` and writes nothing (line 59), an apply returns `{ report, layer_version, entries_sha256 }` (line 57). Failures: 400 `invalid_file` with row errors (line 42), 422 `Validation failed` with issues (line 43). Record `layer_version` and `entries_sha256` in the record file; never the entries.

**Undo:** no rollback endpoint exists; an import is undone by a `replace` import of the CSV exported before it, proved by an equal `entries_sha256` (`TERMINOLOGY.md:205-211`). So each import task first exports the layer and records its version and hash.

**After an import:** the dictionary cache lasts 60 seconds per instance; wait two minutes and check the layer version on the trace before reading an arm (`TERMINOLOGY.md:213`).

---

### 5. Identifier patterns, attribute schema, attribute import, section rule set

#### 5a. Identifier patterns

**Analog:** `src/app/api/rag/admin/identifier-patterns/route.ts:19-27`; limits in `src/lib/rag/identifiers/validate.ts:6-12`; fixture `eval/fixtures/identifier-patterns.json`.

There is no bulk import. One `POST /api/rag/admin/identifier-patterns` per pattern, body (strict):

```json
{ "organizationId": "<organisation uuid>", "name": "sample letter code", "pattern": "\\b[A-Z]{2}-[A-Z]{3}-[A-Z]{3}\\b", "flags": "u", "enabled": true }
```

Limits: 20 patterns per tenant, pattern 200 characters, name 80 characters, flags `u` or `iu`. Refused shapes: `backreference`, `lookbehind`, `nested_unbounded_quantifier`, `matches_empty`, `probe_too_slow`, `no_alphanumeric`, `invalid_regex`, `too_long`, `invalid_flags` (`validate.ts:14-24`). A draft is tried first with `POST …/identifier-patterns/test` (sample up to 10,000 characters). The plan keeps the patterns as a private JSON list in the fixture's shape (`{ "patterns": [ { "name", "pattern", "flags" } ] }`) and loops over it.

After any pattern change: `npm run rag:identifiers -- [--tenant <key>] [--dry-run] [--batch-size 100] [--resume-after <documentId>]` (`src/lib/rag/identifiers/cli.ts:11`), also after `rag:rechunk` (`cli.ts:13-14`).

#### 5b. Attribute schema

**Analog:** `src/app/api/rag/admin/attribute-schema/route.ts:22`, `:51-68`; contract `AttributeDefinition` in `rag-sidecar/src/rag_sidecar/contracts/templated.py:217-229`.

One `PUT /api/rag/admin/attribute-schema?organizationId=<uuid>` per definition (the tenant comes from the query string, `src/app/api/rag/admin/_tenant-data/lib.ts:15-20`), body:

```json
{ "definition": { "key": "alpha_code", "type": "code", "filterable": false, "in_header": false, "in_identifier_index": true, "soft": false } }
```

`type` is `text`, `text_list` or `code`; `in_identifier_index` only on `code` (`route.ts:17-21`); at most 30 definitions; the route answers 404 while `RAG_DOC_ATTRIBUTES` is off (`route.ts:52-53`). Definitions must exist before values are imported.

#### 5c. Attribute import file

**Analog:** `src/lib/rag/ingest/attributes/cli.ts:13-20`; contract `AttributeImportRow` (`templated.py:241-246`); sample `tests/fixtures/contracts/samples.json:18056-18069`.

JSON Lines, one object per line, at most 50,000 rows:

```json
{"source_key": "kb/doc-1", "attributes": {"alpha_code": "X-1", "beta_label": ["value one", "value two"]}}
```

`source` is optional. A value is a string of 1 to 200 characters or a list of up to 50 distinct strings (`templated.py:104-111`, limits at `:63-65`).

Command (`cli.ts:14-19`):

```
npm run rag:attributes -- --tenant <key> --import <file> [--dry-run | --apply]
npm run rag:attributes -- --tenant <key> --reindex-identifiers [--dry-run | --apply]
```

The report always runs first; without `--apply` the command stops after it with exit 2. Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage. It does nothing while `RAG_DOC_ATTRIBUTES` is off or the ingest pipeline is not `unified` (`cli.ts:27`).

#### 5d. Section rule set file

**Analog:** `src/lib/rag/ingest/rules/cli.ts:12-20`; contract `TenantRulesFile` (`templated.py:266-275`), `SectionRuleSet` (`:136-151`), `HeadingPattern` (`:122-133`); sample `tests/fixtures/contracts/samples.json:24561-24612`.

Neutral example (shape of the committed sample):

```json
{
  "schema_version": 1,
  "boilerplate_rules": [],
  "section_rule_sets": [
    {
      "name": "rule set one",
      "doc_type": "general",
      "enabled": true,
      "require_increasing_numbers": true,
      "skip_toc": true,
      "toc_min_run": 4,
      "headings": [
        { "name": "part_1", "pattern": "^Part 1\\b", "flags": "u", "level": 1, "required": true, "restart": true },
        { "name": "part_2", "pattern": "^Part 2\\b", "flags": "u", "level": 1, "required": false, "restart": false }
      ]
    }
  ]
}
```

Limits: 10 rule sets, 60 heading patterns per set, 40 boilerplate rules, pattern 200 characters, no back-reference (`templated.py:60-62`, `:67`, `:130-132`), level 1 to 6, heading patterns unique inside a set, `toc_min_run` 2 to 20, file at most 2 MB. `doc_type` and `source` are optional bindings.

Command (`cli.ts:13-19`):

```
npm run rag:rules -- import --tenant <key> --actor <uuid> --file <path> [--dry-run | --apply]
npm run rag:rules -- export --tenant <key> --actor <uuid> --out <path>
```

Same report-first rule and exit codes as 5c. `--actor` is an admin of the tenant. Stored rows the file does not name are kept. It does nothing while `RAG_SECTION_RULES` and `RAG_PAGE_BOILERPLATE` are both off (`cli.ts:30-32`). The gate wording to copy is medical GM3-2: "reports zero invalid entries; exit 2 (report only) is the expected exit".

Order of the rebuilds that follow these files: `10-RESEARCH.md` Finding 4.5 (import, one rechunk, one relex, identifiers, lexstats, re-embed, query-side arms, any fit last), and one organisation per index state (Finding 4.7, D-58).

---

### 6. Harness, `runner score`, `ship_check`, ledger line

**Source:** `10-RESEARCH.md` Finding 6.7 (lines 475-500), checked here against the argument parsers.

**Harness on the site** (`eval/harness/run-smoke.mts:44-81`; `--org` at line 62, `--no-gate` at 54, `--run-config` at 60, `--citations` at 66, `--rag-mode` at 80):

```bash
RAG_EVAL_SECRET=… npx tsx eval/harness/run-smoke.mts \
  --base-url https://<site> --org <organisation uuid of the arm's index> \
  --golden eval/golden/private/legal/<set>/golden.jsonl \
  --run-config <scratch copy of configs/<arm>.json with "env": {}> \
  --no-gate --out eval/golden/private/legal/<runs>/<arm>
```

Refusals to plan around: `--embedding-profile` with `--base-url` (`run-smoke.mts:190-193`); a non-empty run-config `env` with `--base-url` (`:201-203`). The answer pass is the same command with `--citations` into another `--out`.

**Real-population report from the same traces** (`eval/src/rag_eval/runner.py:190-193` required flags; `--gate-population` at `:213-219`; `--split-manifest` at `:220-226`):

```bash
uv run --directory eval python -m rag_eval.runner score \
  --traces <out>/traces.jsonl --golden <the same golden file> \
  --manifest <out>/run.json --out <out>/real \
  --gate-population .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/configs/gate-population.legal.json
```

Exit 3 with `real_set_too_small` when fewer than `min_items` real gated items exist (`runner.py:56`). The harness's own `report.json` is not on population `real` (it calls `runner score` without the flag, `eval/harness/run-smoke.mts:340-351`), so the second call is required. A document-group `split-manifest.json` next to the golden file is enforced by default (`runner.py:220-226`).

**Verdict, once per reference** (`eval/src/rag_eval/ship_check.py:174-181`):

```bash
uv run --directory eval python -m rag_eval.ship_check \
  --baseline <reference>/real/report.json --candidate <candidate>/real/report.json \
  --target recall_at_10 --seed 20261128 --resamples 10000 \
  --gate-population <the same phase file> \
  --out eval/golden/private/legal/ship/ship-check-<reference>.json
```

`--seed` defaults to 0 and `--resamples` to 10000 (`ship_check.py:38-39`): pass both. `--noise` is added only with a registered per-site file. The output must be under `eval/golden/private/` (`ship_check.py:184-188`). Exit codes `EXIT_OK, EXIT_FAIL, EXIT_INPUT, EXIT_PRIVATE = 0, 1, 2, 6` (`ship_check.py:37`). A task's check can therefore be `test $? -eq 0` recorded as a line marker `ship check vs <reference>: (pass|fail: <codes>)`.

**Tools not used on this site** (D-53): `regression run`, `calibrate refusal --base-url`, `lexical_compare --base-url`, sweeps. They send no organisation or filter by the hash split.

**Ledger line.** File `eval/decisions/test-split-ledger.jsonl` (26 lines today, all `golden_set: fixtures`). Last committed line:

```json
{"config_name": "confirm", "golden_set": "fixtures", "plan_sha256": "6684e250ff5af9b86bf252a2982df22c440082adb06532ecee62e8eb8b3d71fe", "registered": true, "run_id": "6684e250ff5a-confirm-26", "split": "test", "used_at": "2026-11-28T02:12:39Z"}
```

Contract: `TestSplitUse` (`rag-sidecar/src/rag_sidecar/contracts/release.py:105-121`: `run_id` 1 to 128 characters, `config_name`, `plan_sha256`, `used_at`, `registered`, `reason` of 10 to 500 characters and required when `registered` is false) extended by `LedgerLine` (`eval/src/rag_eval/regression.py:213-220`: `golden_set` is `fixtures` or `private`, `split` is `test` only). Legal lines use `"golden_set": "private"`. `run_id` follows the tool's shape `<plan hash first 12>-<config name>-<n>`.

Writer to imitate exactly (`regression.py:734-737`): one line, keys sorted, `exclude_none`, `ensure_ascii=False`, appended, never rewritten:

```python
handle.write(json.dumps(line.model_dump(mode="json", exclude_none=True), sort_keys=True, ensure_ascii=False) + "\n")
```

Every later `regression run` or `decide` parses every line and stops on an invalid one (`regression.py:720-731`), so the scratch step validates each new line with `LedgerLine` before the commit (`10-RESEARCH.md:702-712`) and a task check re-reads the whole file with `read_ledger`.

**Id and count checks before a run** (D-50, D-55): the scratch snippets at `10-RESEARCH.md:677-700` import `rag_eval.split.assign_split` (`eval/src/rag_eval/split.py:16-18`) and `rag_eval.golden_io.load_golden`; they edit nothing.

---

### 7. Fine-tune bundle manifest and `--config` file

**Analogs:** `eval/src/rag_eval/finetune/bundle.py`, `eval/src/rag_eval/finetune/config.py`, `eval/config/finetune.json`, contracts in `rag-sidecar/src/rag_sidecar/contracts/finetune.py`.

**Bundle layout** (`bundle.py:12-13`, `:23-31`): `<out>/<run_id>/` created with mode 0700, an existing directory refused; files `manifest.json` and `chunks.jsonl`. `run_id` matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` (`finetune.py:37`).

**Manifest writer to imitate** (`bundle.py:112-114`): validated by the contract, sorted keys, 2-space indent, trailing newline:

```python
def write_manifest(run_dir: Path, manifest: DatasetManifest) -> str:
    payload = json.dumps(manifest.model_dump(mode="json"), ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    return _atomic_write(Path(run_dir) / MANIFEST_FILE, payload.encode("utf-8"))
```

**Manifest contract** `DatasetManifest` (`finetune.py:332-351`): `run_id`, `purpose` (`private` or `deployment`; `private` means exactly one tenant), `split_rule` (the literal `ft-sha256-first8hex-mod100-80-10-10`), `tenant_keys` (sorted, unique, at least one), `chunks` (count per `train`, `dev`, `test`), `counts` (per split, per `synthetic` or `mined`), `files` (file name → SHA-256), `created_at`. The derived TRAIN-only bundle of D-60 is written by a scratch step through these functions (imported, not edited), so `read_manifest` (`bundle.py:117-118`) accepts it. `sha256_file` (`bundle.py:121-126`) gives the hash the record needs.

**Chunk row contract** `ExportedChunk` (`finetune.py:312-329`): `tenant_key`, `document_id`, `chunk_id`, `chunk_index`, `content_hash`, `document_content_hash`, `language`, `split`, `text`, `token_count`, `is_golden_test_evidence`. The `split` field is the pipeline's own 80/10/10 hash split, not the corpus split (D-60): the scratch step asserts the corpus split per chunk from the private manifest and never relies on this field.

**Config loading** (`config.py:11-17`): `--config <path>` or the committed default; the file must validate as `FinetuneConfig` and unknown keys fail. Top-level keys, all required (`finetune.py:282-297`): `schema_version`, `generator_model`, `judge_model`, `prompts`, `generation`, `filters`, `mined`, `mining`, `split`, `base_models`, `training`, `evaluation`, `retention`, `export`, `prices`. Exactly one base model has `"default": true` (`finetune.py:299-304`).

**Keys the scratch copy changes, and only these** (rule G-FT-2, `MODELS.md:403`; reasons in `MODELS.md:184-190`):

```json
"generator_model": "claude-sonnet-5-5",
"judge_model": "claude-sonnet-5-5",
…
"prices": {
  "generator": {"input_usd_per_mtok": null, "output_usd_per_mtok": null},
  "judge": {"input_usd_per_mtok": null, "output_usd_per_mtok": null},
  "gpu_hour_usd": null,
  "reembed_usd_per_mtok": null
}
```

(`eval/config/finetune.json:3-4`, `:111-116`.) The scratch file sets real prices and a generator and judge model the provider accepts with a forced tool; the key-level diff and the file's SHA-256 are registered before the first paid call. The committed file is not edited (D-05, D-39).

**Commands that take `--config`:** `export` (`export.py:469`), `generate` (`generate.py:525`), `filter` (`filters.py:572`), `kit` (`kit.py:383`), `evaluate` (`evaluate.py:624`), also `mine` and `card` per `MODELS.md:124-142`. `train` reads only the kit (`train.py:564-568`). `generate` and `filter` take `--budget-usd` (required without `--dry-run`) and `--dry-run`. Dispatch table: `eval/src/rag_eval/finetune/cli.py:9-21`. Step order with assertion points A1 to A9: `MODELS.md:376-395`.

---

### 8. Plan file shape

**Analog:** `10-07-PLAN.md` (192 lines).

**Frontmatter** (lines 1-38), keys in this order: `phase`, `plan`, `type: execute`, `wave`, `depends_on` (list of quoted plan ids), `files_modified` (explicit paths), `autonomous` (false when a task is a human checkpoint), `requirements`, `status: proposed`, `estimate` (`tokens`, `raw_tokens`, `tasks`, `confidence`), `must_haves` with `truths` (quoted sentences, each naming the gate ids it meets), `artifacts` (`path`, `provides`) and `key_links` (`from`, `to`, `via`, `pattern`).

```yaml
---
phase: 10-legal-domain-site
plan: 07
type: execute
wave: 4
depends_on: ["10-03", "10-05", "10-06"]
files_modified:
  - eval/reports/phase-10-live/baseline-eval.md
autonomous: false
requirements: [SITE-09, SITE-10]
status: proposed
```

**Body sections, in order:** `<objective>` (one sentence, a `Purpose:` paragraph, then "Rules for every task" as six bullets copied from the plan index, lines 45-51), `<execution_context>` (two `@` paths, lines 55-56), `<context>` (`@` paths of CONTEXT, GATES, PLAN-INDEX, research notes and the records the plan reads), `<tasks>`, `<threat_model>`, `<verification>`, `<success_criteria>`, `<output>`.

**Task** (lines 72-90):

```xml
<task type="auto">
  <name>Task 1: Registration check and export</name>
  <files>eval/reports/phase-10-live/baseline-eval.md</files>
  <read_first>
    - 10-GATES.md section G4
  </read_first>
  <action>
…one paragraph: target check first, registration checks, what is written where, the fixed line the record gets…
  </action>
  <verify>
    <automated>grep -q 'registered before run' eval/reports/phase-10-live/baseline-eval.md && git diff --quiet HEAD -- …/10-GATES.md && test -z "$(git ls-files eval/golden/private)"</automated>
    <fails_when>the registration is not recorded, the gates file changed, or a private file is tracked</fails_when>
  </verify>
  <acceptance_criteria>
    - The record names the gate commit and the golden hash, and states that only dev items are loaded
  </acceptance_criteria>
  <done>The inputs are fixed and private.</done>
</task>
```

A human step is `<task type="checkpoint:human-verify" gate="blocking">` with the extra fields `<what-built>`, `<how-to-verify>` and `<resume-signal>` between `<action>` and `<verify>` (lines 134-155). Its `<automated>` check still greps a recorded line (`owner checkpoint recorded`).

**Threat model** (lines 159-179): a "Trust Boundaries" table (`Boundary | Description`) and a "STRIDE Threat Register" table:

```markdown
| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-10-34 | Tampering | test-split items scored | high | mitigate | loader raises on `split: test`; record states dev only |
| T-10-SC | Tampering | npm/pip installs | high | accept | No package is added to the repository by this plan; scratch-only Python packages are installed in a scratch virtual environment with pinned versions older than 14 days and listed in the summary |
```

**Highest threat id in use across 10-01 to 10-07: `T-10-39`.** Ids T-10-01 to T-10-39 are all taken with no gap. New plans continue at **T-10-40**. `T-10-SC` is a fixed supply-chain row repeated in plans; it is not numbered.

**Output block** (lines 190-192): names `10-NN-SUMMARY.md` in the proposed directory, with the alternative path after the milestone starts, and lists what the summary must hold.

**Plan index rows to add** (`10-PLAN-INDEX.md:17-36`): one row in the Waves table, one in the Plans table (`Plan | Wave | Depends on | Autonomous | Requirements | Summary`), and the new record files in the "File ownership" paragraph. The first line's plan and wave counts change, and the "Later waves (not planned yet)" paragraph shrinks to what v2 still leaves out.

---

### 9. Owner steps and decision table

**Analog:** `.planning/research/legal/OWNER-STEPS.md` (133 lines).

- **Header block** (lines 1-12): status line, date, what the project is, where projects go, the off-limits line naming both references.
- **Part 1, steps** (lines 14-69): `### Step N. <title> (about N minutes)`, numbered actions with the exact URL, UI labels in bold, values in code, "Do not paste it into any chat" on every secret, a closing `Cost:` line where money is spent, and "Tell the orchestrator …" as the hand-back. A v2 step of this kind is the one-time terminology export that needs the owner's own login (D-62).
- **Part 2, variable names** (lines 71-85): table `Group | Names`, no values, sensitive names marked `(S)`.
- **Part 3, decisions** (lines 87-111):

```markdown
| # | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| 12 | Spend caps | in-memory experiment $1; baseline ingest $3; golden set drafting $15; exp2 $3; exp3 $10 | Approve as listed (about $32 in total, all through keys that already have limits) | 10-03, 10-05, 10-06, 10-07 |
```

  Options are lettered `(a)`, `(b)`, `(c)` where a plan greps the answer; "Blocks" names the first plan that cannot run without the decision, or `go-live`, `Phase 9`, `none`. **The highest decision number in use is 18**, so v2 decisions continue at 19. The answer is recorded in `eval/reports/phase-10-live/README.md` as `decision <n>: (<letter>)` (10-01:79, 10-02:79). The medical file uses lettered ids instead (`M1` to `M8`, `X1` to `X3`) with the same record line.
- **Part 4** (lines 113-120): what the sessions do without the owner, closing with the three "never" statements.
- The research notes already list the decisions v2 opens: `TERMINOLOGY.md:474-486`, `BENCHMARKS.md:411-421`, `MODELS.md:417-429`, and D-54, D-56, D-58, D-61 of `10-CONTEXT.md`. Each new resource is its own row with its own cap, separate from the $32 (D-41, `10-CONTEXT.md:111`).

## Shared Patterns

### Target check before any Management API call
**Source:** `10-PLAN-INDEX.md:6`, `10-07-PLAN.md:46`
**Apply to:** every task that calls the Management API or the Vercel connector
The reference equals the legal reference recorded by plan 10-01 and is neither `ppvywaxrycaxrtrrditl` nor `fsgaeysipkukqoocgzbx`; a mismatch stops the plan; each call is one line in `operations.md`.

### Register, then run
**Source:** `10-GATES.md:3`, `10-07-PLAN.md:80-83`, medical `08.1-GATES.md` GM1-2
**Apply to:** every measured task
Before the first run the record gets the gates commit, each configuration file's SHA-256, the plan file's canonical hash, the golden or real set hash and the noise-file commit under the line `registered before run`; the task check runs `git diff --quiet HEAD --` on the gates file and `configs/`.

### Spend cap before each paid call
**Source:** `10-GATES.md:16`, `10-07-PLAN.md:100-103`
**Apply to:** every task that pays a vendor
A shared pre-call counter refuses the call that would cross the cap; the arm is recorded `not run (cap)`; the record carries `<name> spend: $N.NN` checked by a regex that encodes the cap. For fine-tuning the pipeline's own `--budget-usd` is the meter.

### Nothing private in git, no product path touched
**Source:** `10-07-PLAN.md:47-48`, `:148`
**Apply to:** every task that commits
`test -z "$(git ls-files eval/golden/private)"` and `test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests)"`; add only the explicit paths of `files_modified`.

### Prove the configuration from the trace
**Source:** `10-RESEARCH.md:603-606`, medical GM4-1
**Apply to:** every run through the site
Compare `effective_config.rag_env` and `rag_prompt_sha256` of the first trace with the registered file before scoring, and check the registered trace marker of the stage the arm adds. A mismatch stops the task and is recorded.

### Report first, then apply
**Source:** `src/lib/rag/ingest/rules/cli.ts:17`, `src/lib/rag/ingest/attributes/cli.ts:18`, `src/app/api/rag/admin/terminology/import/route.ts:8-9`
**Apply to:** every tenant-data import
The dry run's counts go to the record; exit 2 (or `dry_run: true`) is the expected result of the first call; the apply is a second, separate step.

## No Analog Found

| File | Role | Data flow | Reason |
|---|---|---|---|
| Resource register table (`resources.md`) | record | write-once | No committed register exists; the fields come from D-23 and GP-2. Use the record conventions of section 1 for the file and the field list given there for the rows |
| In-memory public probe scripts and their output tables | scratch utility | batch | The exp1 to exp3 scripts live on `ops/orchestrator-briefs`, not on this branch, and were not read. Use the design in `BENCHMARKS.md` C.2 and the gate text GP-5 to GP-9 |
| A committed `phase_compare` schema 3 spec | config | read by flag | Only the contract was read (`phase_compare.py:2656-2702`); no committed spec of schema 3 was looked up. Validate the scratch spec against `ArmComparisonSpec` before use |

## Metadata

**Analog search scope:** the phase directory; `.planning/research/legal/`; `origin/plan/v6-domain-tuning` (medical phase 08.1 directory and `DOMAIN-SCORECARD.md`); `eval/config/`, `eval/decisions/`, `eval/reports/`, `eval/src/rag_eval/` (`runner.py`, `ship_check.py`, `regression.py`, `phase_compare.py`, `finetune/`), `eval/harness/` (`run-smoke.mts`, `run-config.mts`), `rag-sidecar/src/rag_sidecar/contracts/` (`release.py`, `feedback_loop.py`, `templated.py`, `finetune.py`), `src/lib/rag/terminology/`, `src/lib/rag/ingest/rules/`, `src/lib/rag/ingest/attributes/`, `src/lib/rag/identifiers/`, `src/app/api/rag/admin/` (terminology, identifier-patterns, attribute-schema), `tests/fixtures/contracts/samples.json`, `eval/fixtures/identifier-patterns.json`
**Files read or sampled:** about 45
**Tracked-source check:** every analog path named on this branch is printed by `git ls-files`; the medical analogs are tracked on `origin/plan/v6-domain-tuning` and do not exist in this working tree
**Not verified by running:** nothing was executed. Statements marked as read from a type (3b, `overrides: null`) or taken from the research notes (SQL-side limits, cache timing, fine-tune stoppers) rest on reading only
**Pattern extraction date:** 2026-11-28
