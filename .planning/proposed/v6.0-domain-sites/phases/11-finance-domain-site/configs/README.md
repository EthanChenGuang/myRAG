# Phase 11 registered configuration files

Status: PROPOSED. Written by the planner on 2026-12-04 (branch `plan/phase-11-finance`), before any run. These files hold switch names and values only: no key, no secret, no prompt text, no tenant data, no corpus or question text. They are registered with `../11-GATES.md` (rule V-4): no plan edits them, and a change is a new commit made before the affected run.

How they are used:

- An arm file has three sorted keys, `env`, `name`, `overrides`, and validates as `RegressionRunConfig` (`rag-sidecar/src/rag_sidecar/contracts/release.py`). `overrides` is `{}` when empty, never `null`.
- A variable an arm does not set is left out of `env`. Every pair that is in `env` is set explicitly in the arm's process (`env.sh` of plan 11-05; command `env-sh`).
- The site constants of rule V-13 stand beside an arm's own pairs and are not part of its identity. `RAG_PRIMARY_LANGUAGE` is one of them: its value is owner decision 3, so it is in no arm file.

## Registered now

| File | SHA-256 | What it is | Read by |
|------|---------|------------|---------|
| `f0-default.json` | `f897c96aa62889de167ec894a8f2c6337a659c43e564992fac2845f744302834` | **Reference A** (11-CONTEXT D-39), the general default configuration: the incumbent that `rag_eval.regression` loads (`SHIPPED_DEFAULTS`; the Phase 4.1 decision reads `not_flipped`) plus `RAG_BEHAVIOR_MODE=strict`. Checked equal on 2026-12-04 at `a53cd9fc`; its `env` equals that of Legal's `l0-default.json`. Written down and hashed now, before any run; no plan of the first eight runs it | the scorecard wave (later) |
| `f2-v2-dense.json` | `1b9e7840f0fe85c0399291cd46785eee2763c080ba42b4c7d5d85d11740887b0` | The D-31 baseline through the application: Reference A's pairs with `RAG_PIPELINE=v2` and `RAG_INGEST_PIPELINE=unified`, plus `RAG_SEMANTIC_CACHE=off` and `RAG_SUPPORTED_LANGUAGES=zh,en,it`. `RAG_EMBEDDING_PROFILES`, `RAG_QUERY_TRANSLATE` and `RAG_DOC_TRANSLATION` are left out: the baseline keeps them unset (A-08, D-07) | plan 11-05 (`env-sh`); the DEV reference of later site arms |
| `site-variables.json` | `ead874f7c05dfb96e36f3ae2a1b6a9bbfe7b301bc42e6de440e5b78818c5c410` | The variables of the `rag-fin` deployment: per variable its plan (`11-01`: six names, `SITE_RELEASE_BRANCH=finance-site-release` of 11-CONTEXT A-15 among them; `11-04`: fifteen names, one optional), its kind (`fixed` with its value, `recorded`, `decision`, `secret`), who sets it and whether it is read at build or run time; and `absent`, the names the baseline deployment must not carry. The set is exact: `env-names` fails on a name the table does not list for its stage | plans 11-01 and 11-04 (`env-names`), plan 11-05 (`env-sh`), `11-OWNER-STEPS.md` Part 4 |

## Written later, each committed and pushed before its run

| File | Written by | What fixes its content |
|------|------------|------------------------|
| `gate-population.finance.json` | the scorecard wave | `GatePopulationConfig`, mode `real`; the same content as Legal's file. No plan of the first eight reads it |
| arm files of the site ladder and of the finance arms (lexical, BM25, rerank, tables, quantity, translation, terminology) | the plans of later waves | each is `f2-v2-dense.json` plus the registered switch values of its rule |
| `f1-production.json` (Reference B) | the scorecard wave | general production's live configuration, from values the owner reads on the day |
| `finance-candidate.json`, `scorecard-plan.json` | the scorecard wave | the registration of the finance scorecard |

Price files are not kept here: each paying plan commits its own `eval/reports/phase-11-live/prices-11-NN.md` before its first paid step (rule V-5).
