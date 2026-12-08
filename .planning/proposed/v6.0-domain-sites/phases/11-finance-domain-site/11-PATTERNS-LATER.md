# Phase 11 later waves: Pattern Map (plans 11-10, 11-19 to 11-23)

**Mapped:** 2026-12-07, branch `plan/11-later-waves`, read only. Complements `11-PATTERNS.md` (plans 11-01 to 11-09).
**Paths:** `P11` = this directory; `P10` = `../10-legal-domain-site`; `K10` = `P10/checks/phase10_checks.py` (3,433 lines); `K` = `P11/checks/phase11_checks.py` (3,506 lines). Line ranges of a command run from its `def cmd_*` to the line before the next `def cmd_*`. All paths are git-tracked planning or source files (no mirror paths).

## 1. Plan 11-10: helper and registration

### 1.1 What stays and where the tables are

| Thing | Location in `K` | 11-10 adds |
|---|---|---|
| Caps, step caps, words, models | `CAP_USD` 107, `STEP_CAPS` 109-115, `CAP_PART` 116, `ANTHROPIC_MODELS` 125, `NOT_ON_ANTHROPIC` 128, `STEP_WORDS` 137 | item 1: `site-ladder`, `site-rerank`; item 2: `embed-a`.. caps; item 3: `terminology-build` 20, `terminology-build-fable` 35, `terminology-arms` 7; item 4: `xling-estimate`, `doc-translation`, `doc-translation-zh`, `doctr-arms` (fragments item-1 l.255-259, item-3 l.231-240, item-4 l.146-160) |
| Language constants | `LANGS` 77, `CELLS` 78-80, `POOLED` 81 | used by every new reading; Legal has no counterpart (one language pair) |
| Registered SQL | dict at 1497-1536 (`embed-bytes`, `org-counts`, `tenant-documents`, `migrations`, `catalog`, ...); `sql` 1583-1605, `sql-expect` 1606-1695 | `index-state` (copy K10:1659, add `chunks_current_ready`, `legacy_vectors`, `profile_vectors`, `stats_state`, `active_profile`, `documents`), `newer-migrations`, `reembed-runs`, `db-size`, `profile-registry`, `profile-vectors`, `term-layers`, `language-shares`, `translation-counts`, `translation-settings`. Legal dict for shape: K10:1652-1673 |
| Generic gates | `preflight` 784-925, `owner-started` 1888-1948, `auto-step` 1949-2009, `spend` 1696-1839, `anthropic-route` 767-783, `readings` 2959-3089, `review-note` 1444-1582, `env-sh` 2150-2264, `env-names` 2494-2560, `vercel-state` 2370-2457, `golden-review` 1228-1277 | table entries; `spend` new bases `query_bytes`, `reembed_tokens`, kind `provider_report`; `readings --rules g6|g7|g7b|g7s|g8|g9e|g9t`; `owner-started`/`auto-step` accept registered not-run readings without a preflight dir |
| Gate amendment hook | `GATE_AMENDMENTS` (Legal K10:207; NOT_RUN K10:316; `CLEANUP_STEPS` K10:420; `OUTCOME` K10:543) | one entry for the later-waves gates commit with steps OS-11-1..OS-18-4 |

### 1.2 New commands and their analogs

| Command (item) | Closest analog | Finance difference |
|---|---|---|
| `run` (1; 2 adds `--request-option`, `--bm25-control`, `--runs-under`; 3 `--registered @rec::label`, `--plus`; 4 `--base`) | K10 `run` 834-911 | `--tenant-request/--tenant-documents` (every candidate doc must be R's or L's), `--refused none\|as-floor`, `--kept-max 10` for twins, per-category counts over 5 categories (pitfall 1), run dir names `<arm>[-twin][.repeat\|.served\|.attempt-N]` |
| `run-usage` (1) | K10 `run-usage` 1951-2050 | prints `computed` `query_bytes` and rerank `response` lines; no generation unit |
| `bm25` (1) | K10 `bm25` 912-924 | same three parts; two saved `lexstats check` files |
| `index-state` (1,2,3) | K10 `index-state` 3271-3287 + query K10:1659 | union of columns; accept both four-flag form and item 2's `--before/--after PREFIX` (item-1 l.290); `--org R\|L` |
| `migration-state`, `registry`, `storage` (1,2) | `sql-expect` K 1606-1695 | new, read one saved answer pair against the record |
| `probe-a` (1) | K10 `probe-a` 925-973 | `not servable on R (<reason>)` is a reading |
| `logged` (1,2,3) | K10 `logged` 1879-1916 | saved outputs of `rag:reembed`, `rag:lexstats check`, `rag:embedding status` |
| `arm-files` (1,2) | `configs/README.md` hash table; `pushed` K 286-429 | twin = arm + exactly the G6-1 changes (`final_top_k: 10`, refusal off); no Legal analog (Legal's `-ts` files are alternate bases, not twins) |
| `subset`, `tracer-parity`, `rank-source`, `ladder-arms`, `ladder-not-run` (1) | `exp1-subset` K 2010-2038; `readings` K 2959-3089 | new; tracer per category (pitfall 1) |
| `run-identity`, `latency`, `smoke` (2) | K10 `iso-runs` 2247-2274, `prompt-identity` 2226-2246 | new |
| `profile-served --kind embedding\|binding` (2) | K10 `profile-served` 3068-3115 (chunking kind) | embedding vectors per candidate chunk |
| `site-candidate` (2) | K10 `candidate` 2843-2924 | deployable subset, no hosted reranker flag |
| `first-state` (2,4) | K10 `first-state` 2368-2471 | item 2: site variables of 11-14; item 4: `translation-settings` row |
| `terms --stage sources` (3) | K10 `terms` 1501-1551 | three-language occurrence check per source |
| `term-read` (3) | K10 `term-review` 3164-3258 + `golden-review` K 1228-1277 | machine read instead of reviewer: one well-formed verdict (`ok/error/unread`, K10 `MACHINE_VERDICTS` 1170) per drafted row; only `ok` rows imported |
| `term-can-act`, `term-dry-runs`, `term-layers` (3) | K10 `term-applies` 1450-1500, `json-count` 1772-1810 | expected matches per nine cells; dry runs per organisation L/E |
| `term-applies` (3) | K10 1450-1500 | apply only after its dry run, tenants from `PRIV/site/organisations.json` |
| `term-iso` (3) | K10 2518-2545 | L has matches; E and R none; `--cold` five latencies |
| `layer-state` (3) | K10 1811-1878 | `--first-before W-NN`, `--build-label` |
| `translate-shares`, `gate-counts`, `miss-recovery`, `translation-counts`, `translation-legs` (4) | `lang-shares` K 2787-2864; `miss-causes` K 3258-3311 | read code constants from git at the recorded commit (`GATE_RULE_IDS`, R8 thresholds) |

Tests first in `checks/test_phase11_checks.py` (861 lines, plan 11-09 pattern: one class per command; one test parsing every `<automated>` line of 11-11..11-18 with `build_parser()` + `bash -n`, item-2 l.286). Legal analog of a helper-only plan: `P10/10-24-PLAN.md`, `P10/10-25-PLAN.md`.

### 1.3 Arm files and twins (`P11/configs/`)

| Pattern | Source |
|---|---|
| Arm shape `env`/`name`/`overrides`, sorted keys, `RegressionRunConfig` | `P11/configs/README.md` l.5-9; `P10/configs/README.md` l.5-12 |
| Ladder naming and base chain | `P10/configs/l2-v2-dense.json` → `l3-lexical` → `l4-bm25` → `l5l-local-rerank(-ts)` / `l5v-voyage-rerank(-ts)`; Finance `f2-v2-dense.json` is the base, f3/f4/f5* follow |
| Hash registration | table "Registered now" in both READMEs; Finance moves rows from "Written later" (README l.20-27) to "Registered now" with SHA-256 |
| Plan file | `P10/configs/dev-arms-plan.json`, `dev-site-arms.json` (RegressionPlan, phase_compare spec) |
| Twin (Finance only) | `<arm>-twin.json` = arm + G6-1 changes; Finance's own rule, checked by `arm-files` |
| Language | `RAG_PRIMARY_LANGUAGE` stays out of arm files (site constant, decision 3) |

### 1.4 Gates revision for later groups

| Legal pattern | Where | Apply to Finance |
|---|---|---|
| Revision list at top of gates file, one dated bullet per revision/amendment naming restated/new rules | `P10/10-GATES.md` l.12-19, full text paragraphs l.23-25 | `P11/11-GATES.md` header: one bullet "Revision 3 (later waves)" adding G6..G9 sections after G4 (l.202) |
| Later groups appended as `## G<n>. <title> (plan 10-NN)` | `P10/10-GATES.md` l.174 (G8), 209 (G9), 222 (G10), 236 (G11), 249 (G12), 267 (G13), 278 (G14), 295 (G15), 310 (G16), 344 (G17 "reading rules registered now; no plan yet") | G6 item 1, G7 item 2, G8 item 3, G9 item 4; G17-style "registered, no plan yet" section for stubs 11-19..11-23 |
| Ledger per revision with hashes | `P10/10-REVISION-2-LEDGER.md` ... `-10-LEDGER.md`; `P10/10-AMENDMENT-1/2-LEDGER.md`; Finance `P11/11-REVISION-1/2-LEDGER.md`, `11-AMENDMENT-2-LEDGER.md` | `11-REVISION-3-LEDGER.md` (gates hash before/after, `GATE_AMENDMENTS` entry) |
| Plan index revision preamble + per-plan contracts | `P10/10-PLAN-INDEX.md` l.1-30 ("No plan was added, removed or renumbered..."); `P11/11-PLAN-INDEX.md` sections Waves l.34, Plans l.43, Plan contracts l.60, Paid steps l.144, Decisions l.163, Write runs l.186, File ownership l.195 | rename title to 11-01..11-23; add rows per fragment (item-2 l.317) |
| Threat ids per plan | `T-11-<10*(NN-2)>..+9` (11-03 → T-11-20.., 11-17 → 160.., 11-18 → 170..) | 11-19 → T-11-180.., 11-20 → 190.., 11-21 → 200.., 11-22 → 210.., 11-23 → 220.. |

## 2. Stub plans 11-19 to 11-23

### 2.1 Fixed references (grep of plans and drafts)

| Number | Referenced as | Where |
|---|---|---|
| 11-21 | organisation L; `REC/site-l-index.md`, closing line `site L index recorded`, `11-21-SUMMARY.md` | 11-11 l.82; 11-12 l.6, 24, 76, 174, 235; 11-16 l.6, 53, 107-137; 11-18 l.6, 23, 50, 114-149; item-1 l.59, 105, 113; item-2 l.29-51, 111, 290, 317-338; item-3 l.18, 25, 263-318; item-4 l.13, 19, 198-202 |
| 11-22 | finance candidate incl. other query-layer transforms | item-4 l.10 |
| 11-19, 11-20, 11-23 | no plan reference (hits are threat ids T-11-19..23 in 11-02 l.280, 11-03 l.233-236 and dates `2026-11-20`) | free |

### 2.2 Proposed numbering

| Plan | Subject | Legal analog(s) | Depends on | How Legal wrote it / not-met branch |
|---|---|---|---|---|
| **11-19** | Tables, quantity tokens, calculation (Research B Q8 b) | none for tables; `P10/10-19-PLAN.md` for relex/rechunk on L; G11 at `10-GATES.md` l.236 | 11-21, leader with `RAG_LEXICAL_SEARCH=true` | readings `cannot act (zh: one table)`, `not exercised (<n> items)` for `cv`/`multi_step_calc` (24 DEV each), `site rebuild arms: not run (no organisation L)` (G11-2) |
| **11-20** | Section rules + attributes, fine-tuning, finance system prompt (Research B Q8 a) | `10-10` (tenant files), `10-19` (G11), `10-15` + `10-18` (G12, caps pilot 3 / stage 1 20 / vectors 0.50 / GPU 25), `10-16` (G13) | 11-21, leader | `prompt arm: not run (no reviewer)` (Amendment 2, `10-GATES.md` l.19/25; G13-1); `training: not run (cap not approved)`; `structure: not run (rules did not change the cut)`; no slot bound (G12-11). Legal split this into four plans; Finance keeps one stub and may split on promotion |
| **11-21** | Organisation L, second full index (Research A Q8 a) | `P10/10-14-PLAN.md` (G9, l.209) | ladder leader (11-11), decision 19 | outcome `no organisation L` (G16-12 style, `10-GATES.md` l.12 item 7); cap `index-l` $3.00, 43,000 chunks, sidecar `--extra chunking --extra hidden-text` |
| **11-22** | Finance candidate (configuration record) incl. other query-layer transforms (condense/expand/decompose/HyDE/date) | `P10/10-20-PLAN.md` (G15, l.295); `K10 candidate` 2843-2924 | 11-12..11-19/11-20 readings, 11-17 gate counts | candidate built from one line per arm; arms without readings carry their registered not-run line |
| **11-23** | Real set, scorecard, go-live (Research A Q8 b) | `P10/10-13-PLAN.md` (G14 l.278), `10-21` + `10-23` (G16 l.310); `K10 real-freeze` 1321-1397, `real-labels` 1398-1449, `scorecard-files` 2546-2619, `scorecard-runs` 2620-2757, `verdict` 2769-2842, `expert-grant` 3288-, `review-route` 3130-3163 | 11-22, reviewer (A-20: none found), local station `RAG_DOMAIN_EXPERT_REVIEW=true` | plan from the start with `G<n>: not met: no real set` and `finance scorecard: not built (no real set, G<n>)` (copy `P10/10-13-SUMMARY.md` l.18-20, 35, 62); `configs/f1-production.json`, `gate-population.finance.json`, `finance-candidate.json`, `scorecard-plan.json` (README l.22-27) |
| (deferred) | Chinese issuers, Docling host, `myrag-staging` (Research A Q8 c) | none | rule G5-8, new groups → new set version | no number: record as a deferred line in `11-PLAN-INDEX.md` (no cost basis, blocks nothing); or 11-24 if the owner wants it planned |

Order note: numbers do not imply waves. 11-21 runs before 11-19, 11-20 and 11-18; 11-22 after them; 11-23 last (Legal: 10-13 numbered before 10-14 but closed independently).

## 3. Product commands driven by later plans

| Command | Entry (`package.json` line) | Parser / key lines | Used by |
|---|---|---|---|
| `rag:reembed` | l.19 → `src/lib/rag/ingest/reembed/cli.ts` (294) | flags l.33 (`--profile`, `--tenant`, `--resume`, `--rollback`, `--derive-from`), `--dry-run` l.46, values l.69-74 | 11-12 (G7-2), 11-20 recaption, 11-21 |
| `rag:embedding` | l.38 → `src/lib/rag/embeddings/cli.ts` (919) | dispatch l.170-291: `status` 170, `rollback` 172, `record-evidence` 174, `activate` 203, `bindings` 216, `bind` 218, `activate-binding` 243, `ft-consent` 254, `ft-models` 256, `ft-bind` 258, `ft-check` 286, `verify-route` 291 | 11-12/13 (status before/after, G6-14 no activation), 11-20 FT |
| `rag:lexstats` | l.28 → `src/lib/rag/lexical/stats-cli.ts` (405) | commands l.23, flags l.67-90 (`--tenant`, `--all`, `--cluster`, `--repair` only with check) | 11-11 (decision 18), 11-21 (L stats first) |
| `rag:translate` | l.36 → `src/lib/rag/ingest/translate/cli.ts` (171) | flags l.28-29, budget l.53, `--reembed` exclusions l.63 | 11-18 |
| `rag:attributes` | l.16 → `src/lib/rag/ingest/attributes/cli.ts` (144) | flags l.24-25, dry-run/apply exclusive l.50 | 11-20 |
| `rag:rules` | l.17 → `src/lib/rag/ingest/rules/cli.ts` (180) | `import`/`export` flags l.25-28, l.54 | 11-20 |
| `rag:table-rows` | l.32 → `src/lib/rag/tables/cli.ts` (54) | `main` l.39 | 11-19 |
| `rag:relex` | l.26 → `src/lib/rag/ingest/relex/cli.ts` (165) | flags l.22, `--dry-run` l.31, `main` l.80 | 11-19 (quantity), 11-20 |
| `rag:rechunk` | l.24 → `src/lib/rag/ingest/rechunk/cli.ts` (198) | flags l.30 (`--profile`, `--tenant`, `--resume`, `--doc-type`), `main` l.87 | 11-19, 11-20 (header, section rules) |
| Terminology admin | `src/app/api/rag/admin/terminology/import/route.ts` POST l.11 (CSV or JSONL; `dry_run` default, l.8-9, 33-36, 50); `versions/route.ts` GET l.8; `export/route.ts` GET l.8 (CSV); `[id]/route.ts` PATCH l.18, DELETE l.47 | 11-15, 11-16 (`term-applies`, `layer-state`) |
| Eval run route | `src/app/api/internal/rag/run/route.ts` (1,472) POST l.703; secret `RAG_EVAL_SECRET` l.708; body fields incl. `include_answer` l.722; `organization_id` in multi-tenant l.729; `evalScope` with `RAG_EVAL_ALLOWED_SCOPES` l.731-733 | all site arms (G6-1 route) |

## 4. Shared patterns for every later plan

| Concern | Source |
|---|---|
| Registration proof first | `K pushed` 286-429 (Legal K10 283) |
| Decisions by value | `K decisions` 926-947 |
| Caps and not-run readings | `CAP_USD`/`STEP_CAPS` K 107-116; Legal `NOT_RUN` K10:316 |
| Write runs W-NN with dry run then go | `K owner-go` 430-613; V-10 in `11-PLAN-INDEX.md` l.186 |
| Saved request/answer reads, queries from file (pitfall 9) | `K sql` 1583-1605 |
| Environment per process | `K env-sh` 2150-2264, proxy preload (Research A Q9 pitfall 2) |
| Phase outcome lines | Legal `OUTCOME` K10:543, G16-12 (`10-GATES.md` l.12 item 7) |

## Metadata

Searched: `P11` plans, drafts, research addenda, `checks/`, `configs/`; `P10` plans 10-10..10-25, gates, index, ledgers, `checks/`, `configs/`; `package.json`; ten product entry files. Pattern extraction date 2026-12-07.
