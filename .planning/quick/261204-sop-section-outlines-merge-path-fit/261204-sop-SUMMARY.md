---
phase: quick-261204-sop
plan: 01
status: complete
subsystem: rag-ingest
tags: [chunking, section-outlines, section-path-fit, switch, merge]
requires: [quick-261127-074]
provides:
  - feat/section-outlines on top of main dc4947cf
  - RAG_SECTION_PATH_FIT switch (default false)
  - tests/rag-e2e/defaults-equal-section-outlines.test.mts
plan_head_before: dc4947cf
---

# Quick 261204-sop: section outlines brought up to date with main, path fit behind a switch

## What the feature does

`feat/section-outlines` holds two changes:

1. **Section outlines (`RAG_SECTION_OUTLINES`, quick 261127-074).** A data-driven pass before chunking. An operator JSON file named by the
   variable lists numbered section markers; markers found mid-line become Markdown headings, contents runs and cross-references are skipped,
   and a file holding several products is split into labelled variants. It runs in `chunkDocument`, the parent-child and profile builders,
   the unified chunk stage, the publish dual-write and `rag:rechunk`. Outlined chunks carry `metadata.section_outline` (`id@version`) and
   the ingest fingerprint gets `chunk_prep.section_outline`. This already had a switch: empty (default) is off.
2. **Section path fit (`fix/chunk-long-heading-path`, merged into the branch).** When the parser marks a long paragraph as a heading, the
   section path took almost the whole chunk budget, so content was cut to about one token per chunk (one 84 KB document gave 6,896 children
   and a 93 MB profile write that the API edge rejected). `fitSectionPath` shortens such a path. On the branch this ran **unconditionally**:
   it changed today's chunk output, and the branch re-recorded the legacy chunk snapshot (21 keys) and the table-header snapshot (34 keys).
   This was the missing on/off switch.

## Switch

`RAG_SECTION_PATH_FIT=false` (default; `true` turns the fit on). Ingestion-side, mechanism `rechunk`. With it off, the chunkers keep every
section path as before: both snapshots are restored to main's recording and pass unchanged.

Threading: `MarkdownChunkOptions.sectionPathFit` → `chunkSection` / `chunkTableSection`; the `Chunker` signature takes a fourth optional
argument passed through `budget()` to every chunker kind; `chunkParentChild` takes it in its options object (`sectionPathFit`) for
structure parents, fixed parents and children; `buildProfileChunks`, the unified chunk stage, the publish dual-write and `rag:rechunk` read
`IngestConfig.sectionPathFit`. `rechunkDryRunKeys` names `RAG_SECTION_PATH_FIT` when the proposal is `true` (stored fingerprint parts cannot
show which documents have over-long paths).

Synced to: `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (three templates), Config UI checkbox in the data group
(next to the outline file), `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`,
`src/lib/rag/config-gate/rag-affecting.generated.json`, and the generated switch tables of README_RAG_PIPELINE.md.

## Commits

| Step | Commit | Message |
|------|--------|---------|
| merge | cc15d1c5 | Merge origin/feat/section-outlines into exec/quick-section-outlines |
| switch | d08244de | feat(quick-261204-sop): RAG_SECTION_PATH_FIT gates the section path fit; defaults equal main |
| docs | 46fd6e0b | docs(quick-261204-sop): regenerate README_RAG_PIPELINE switch tables for the two section variables |
| fix | (see git log) | fix(quick-261204-sop): init-env label lines for the two section variables |

Merge conflicts (both sides kept): ingest config (`embedCheckpoint`, `chunkingPublishWrite` and `sectionOutlinesPath`), profile chunk
metadata (attribute header stamp and outline stamp), rechunk and publish dual-write inputs (`attributeHeader` and `sectionOutline`, with
main's profile write planning). `scripts/init-env.js` takes main's layout plus `RAG_SECTION_OUTLINES`. `.planning/STATE.md` keeps main's
version (the branch's STATE row for 261127-074 is not carried; STATE is the orchestrator's).

## Deviations

- main's `check-config` now requires full manifest metadata; `RAG_SECTION_OUTLINES` lacked it (`type`, `requires`, `default`, `group`,
  `label`, `ragAffecting`). Both section variables now carry it, marked `ragAffecting: true`, which adds them to the config-gate list.
- `tests/rag-e2e/defaults-equal-phase54.test.mts`: its pin check lists `RAG_SECTION_OUTLINES` and `RAG_SECTION_PATH_FIT` under
  `LATER_PIN_ADDITIONS` (pinned to their defaults), the way b4c8211b allows later pin additions by name.
- The branch's two path-fit tests now pass `sectionPathFit: true`; off-case tests were added beside them.

## Gates run

- `npm ci --ignore-scripts`: ok. `uv sync --locked` in rag-sidecar (chunking, preflight) and eval (all extras): ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: 0.
- check-rag-boundary, check-zod-isolation, check-config, check-settings-classification, check-language-literals: ok.
  `npx tsx eval/harness/eval-env.mts --check`: ok.
- vitest, 144 files that import a changed module: 2909 passed, 17 skipped. Full `npx vitest run` (env.ts changed): 1076 files passed, 4 tests
  failed in 2 files, both caused by this change and fixed after the run: rag-pipeline-doc drift (README tables regenerated, 46fd6e0b) and
  env-template-groups (init-env label lines). Both files rerun: 297 passed.
- `node --import tsx --test`: defaults-equal-section-outlines (4/4), defaults-equal-phase54 (14/14), phase32-all-off (14/14).
- rag-db, single and multi-tenant: rechunk (25), fingerprint-impact (9), section-rules-ingest (8), profile-chunk-writer (22),
  fingerprint-backfill (12), boilerplate-rechunk (3): all pass in both modes. No SQL changed.
- scripts/tests rag-settings-hash, config-server-rag-gate-save, config-gate-core, check-config.test: 179 pass.
- pytest rag-sidecar phase33 contracts, settings classification and contract export: 97 passed. `npm run gen:schemas`: no diff.

## Design skills

- frontend-design: not applicable; one checkbox that reuses the markup of the neighbouring `RAG_DOC_ATTRIBUTES` control.
- Impeccable: not applicable, for the same reason.
- web-design-guidelines: pass. The checkbox has a wrapping label, `name` equal to `id`, `autocomplete="off"`, `aria-describedby` on the
  help text, and the variable name shown in `<code translate="no">`.

## No migration

The feature adds no SQL; no migration number was taken.

## For the owner

- Decide whether to turn `RAG_SECTION_PATH_FIT=true` on. It changes chunks only where a section path leaves almost no room for content
  (on the fixtures: Chinese heading paths at 24-token budgets and report-zh-table at 48-token children; no 512-token key changes).
  Existing documents change only after `npm run rag:rechunk -- --profile <id>` (non-legacy profiles) or
  `npm run rag:rebuild -- start --mechanism reparse` (legacy chunks).
- To use section outlines: write an outline file and set `RAG_SECTION_OUTLINES` to its path, then rechunk.

## Deferred

- AGENTS.md lines (not edited): the two switches under Phase 3.3 "Templated collections" (`RAG_SECTION_OUTLINES` path, outlines stamp and
  fingerprint part; `RAG_SECTION_PATH_FIT=false` with its rechunk/reparse note).
- Config UI zh and it strings for both section controls (`RAG_SECTION_OUTLINES.*`, `RAG_SECTION_PATH_FIT.*`); English only today.
- The ingest fingerprint has no part for `RAG_SECTION_PATH_FIT`: documents cut with and without it share a fingerprint, and the impact
  dialog sends the count to the re-chunk dry run. A `chunk_prep.section_path_fit` part (Pydantic contract plus generated Zod) would make it
  countable.
