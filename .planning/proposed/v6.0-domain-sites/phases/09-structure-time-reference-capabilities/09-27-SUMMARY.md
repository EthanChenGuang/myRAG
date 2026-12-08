---
phase: 09-structure-time-reference-capabilities
plan: 27
requirements: [CAP-10]
status: complete
branch: exec/09-27
base: e668b32f (exec/09-03) merged with ca14e0b3 (exec/09-05)
---

# 09-27 SUMMARY: the cap fixture corpus and its manifest

Fifteen invented documents (five per language) and `eval/fixtures/cap-corpus/manifest.json`. Executed inline by one session (no executor subagent). No paid call, no migration, no SQL, no hosted project. Planned on Opus (Fable at limit).

## Commits

| Commit | Task | What |
|--------|------|------|
| 0c88b12b9 | 1 | English documents; manifest with every key, English entries |
| 39a358a2f | 2 | Italian documents and entries |
| 65e5a0a9a | 3 | Chinese documents and entries |

The three languages were written by one scratch generator (not committed) and committed one language at a time; the files at the last commit are byte-identical to a single full generation.

## Documents (names as planned, no rename)

Per language `<l>` in `en`, `it`, `zh`: `cap-orrin-handbook.v1/v2/v3.<l>.md` (filename `cap-orrin-handbook.<l>.md`, lineage `cap-orrin-handbook-<l>`, `created_at` 2023-01-01, 2024-01-01, 2025-01-01), `cap-orrin-sheet.<l>.md` and `cap-pell-guide.<l>.md` (`created_at` 2023-01-01). Fixture-meta carries only `doc_type` `general`, `filename`, `lineage`, `version`, `created_at`. `<!-- chunk -->` between inner units; the first inner unit of a top-level unit carries its heading.

- Handbook: top units 2, 3, 4; inner 2.1-2.2, 3.1-3.3, 4.1-4.3. Guide: 3, 4, 5; inner 3.1-3.3, 4.1-4.2, 5.1-5.2 (shares 3.1, 3.2, 3.3, 4.1, 4.2 with the handbook). Sheet: 7, 8, 9; inner 7.1-7.2, 8.1-8.2, 9.1.
- Numbered (`1.`, `2.`) and lettered (`(a)`, `(b)`) lines in at least two inner units of each document.
- Topic: an invented depot's lantern routines (lamps, wicks, shutters, ember trays, slates, chalk, cords).
- Guide 3.3 holds no value and is cited only by handbook 3.3 (the no-answer expansion target). Handbook 3.3 has no value either (not an asked unit).

## Names as written (fixture text, neutral)

| | en | it | zh |
|---|---|---|---|
| Top-level marker | `Tessel <n>` | `Vessa <n>` | `第<n>簇` |
| Inner marker | `<n>.<m>` | `<n>.<m>` | `<n>.<m>` |
| Document names in text | `Orrin-Handbook`, `Orrin-Sheet`, `Pell-Guide` | `Manuale-Orrin`, `Scheda-Orrin`, `Guida-Pell` | `《奥林手册》`, `《奥林清单》`, `《佩尔指南》` |
| Document keys | `orrin-handbook`, `orrin-sheet`, `pell-guide` | `manuale-orrin`, `scheda-orrin`, `guida-pell` | `奥林手册`, `奥林清单`, `佩尔指南` |
| Imported aliases (handbook / sheet / guide) | `OHB7`, `Brassbook` / `OSH2`, `Tallycard` / `PG4`, `Wickfolio` | `MOR5`, `Ottonario` / `SCO3`, `Tacchetta` / `GPL8`, `Stoppinario` | `奥手甲`, `铜纹册` / `奥单乙`, `刻痕卡` / `佩指丙`, `芯卷集` |
| Terminology variant (sheet) | `Tallyleaf` | `Brunivela` | `柏木簿` |
| Unknown aliases (unresolved cases) | `Zorbloc`, `Quenfile` | `Velmoro`, `Quarzetto` | `蓝岩函`, `雾港录` |

No alias, terminology variant or unknown alias occurs in any corpus file. Cross-references in the text are written in the long spelling (`Pell-Guide Tessel 4.1`, `Guida-Pell Vessa 4.1`, `《佩尔指南》第4簇第1格`), so the reference patterns find them.

## Decisions under standing authority (owner may overturn)

1. **Document key from an attribute.** The tenant reference file names `document_key_attribute` `reference_document_key`; `document_keys` holds the attribute value plan 09-29 writes. The key equals the document's name in the text after `normalizeDocumentKey` (NFKC, lower case), so the "plain" lookup case spells the name as written.
2. **Single-token document names.** A linear pattern cannot bound a free multi-word name, so names are one hyphenated token (Latin) or the text inside `《》` (Chinese).
3. **Key template and unit paths.** `{doc} {part}.{item}`; a unit path is `["part=<n>", "item=<m>"]` (the `level=marker` form of 09-RESEARCH-C), taken from the heading path `["Tessel 3 …", "3.2 …"]` by the unit patterns.
4. **The manifest keeps 09-05's shared keys** `vocabulary`, `document_scopes`, `glossary` (empty) next to the plan's keys, because the shared isolated-tenant loader reads them. No `effective_dates` key.
5. **Terminology row** layer placeholder `__CAP_TENANT_KEY__` (plan 09-29 replaces it), kind `alias`, mode `one_way`, canonical the sheet's name as written (without `《》`).
6. **Unresolved cases** carry `alias: "none"`; the two number cases use 6.4 (handbook) and 2.7 (guide), numbers no document has.

## Tenant reference file

Validated with `rag_sidecar.contracts.references.TenantReferenceFile` (plan 09-03): `ok reference_file TenantReferenceFile`.

- Reference patterns (5): `en_marker_form` `(?<doc>[\p{L}][\p{L}\p{N}-]{0,39})\sTessel\s(?<part>\d{1,3})\.(?<item>\d{1,3})` (iu), `it_marker_form` (same with `Vessa`), `latin_colon_form` `…(?<doc>…):(?<part>…)\.(?<item>…)` (iu), `zh_marker_form` `《(?<doc>[^《》]{1,40})》第(?<part>\d{1,3})簇第(?<item>\d{1,3})格` (u), `zh_number_form` `《(?<doc>[^《》]{1,40})》(?<part>…)\.(?<item>…)` (u). Two spelling styles per language: marker form and colon / number form.
- Unit patterns (4): `^Tessel\s(?<part>\d{1,3})\b`, `^Vessa\s(?<part>\d{1,3})\b` (iu), `^第(?<part>\d{1,3})簇`, `^\d{1,3}\.(?<item>\d{1,3})\b` (u).
- 18 imported aliases.
- All nine patterns pass `validateIdentifierPattern` (static rules and probe witnesses); the four unit patterns also pass `validateTenantLinePattern('heading', …)`. No nested quantifier, no back-reference.
- A scratch check (normalization as 09-08 specifies, JS regex with the stored flags) shows: every spelling of every case matches exactly one pattern, and the two spellings of a case use two different patterns; every lookup case resolves to its unit's key and path (through the key, an imported alias, or terminology then key); no unresolved case resolves to a stored unit; the corpus text yields exactly 51 cross-reference matches (17 per language = the citations, counted once per handbook version), all resolving; every heading matches a unit pattern.

## Counts

- Units (asked): 54 (18 per language: 7 handbook, 6 guide, 5 sheet). Quotes: 96 (each handbook unit has three, one per version; others one). Every quote occurs in its own file and in no other.
- Citations: 21 (7 per language: 5 handbook to guide/sheet, 2 guide to handbook).
- Reference cases: 27 (per language 5 `lookup`, 4 `unresolved`; 4 of 5 lookups use an alias; one lookup with `as_of` `2024-06-15`).
- `validity` and `document_keys`: 15 entries each. Version labels: `first/second/third issue`, `prima/seconda/terza tiratura`, `第一版/第二版/第三版`.

## Stub document

`eval/fixtures/cap-corpus/en/cap-stub.en.md` unchanged. Its golden item still answers from it (rank 1). No test of 09-05 was edited.

## Gates run (2026-12-07, local)

| Gate | Result |
|------|--------|
| Task 1-3 corpus checks (`loadCorpus`) | `ok corpus en 5`, `ok corpus it 5`, `ok corpus 5,5,5` |
| reference_file validation (sidecar, after `uv sync --frozen`) | `ok reference_file TenantReferenceFile` |
| Quote and domain scan over every file (Task 1 command) | `ok quotes 96 domain words 0` |
| Manifest cases (Task 2 and 3 commands) | `ok it cases 9`; `ok manifest cases 27 validity 15` |
| Stub golden, prechunked (`eval/out/09-27`) and ingest (`eval/out/09-27-ingest`), `--no-gate` | both exit 0, report.json written, recall@10 1.000 |
| `node --import tsx --test tests/rag-db/cap-fixture-tenant.test.mts` (compares the loaded filenames with `loadCorpus`, single- and multi-tenant) | 2 passed |
| `npx vitest run tests/eval-cap-routing.test.ts` | 8 passed |
| Main set, prechunked `--gates-report-only false_refusal_rate` | exit 0, gate PASS, `paired.all_zero == true` |
| Main set, ingest | exit 0, gate PASS, `paired.all_zero == true` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification | all exit 0 |
| `git diff --name-only` against the merge base of 09-03 and 09-05 | only the sixteen planned files (plus this SUMMARY); main corpus, main golden file, baselines, ingest fixtures and the stub untouched |

Setup per brief: `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip` (exit 0), `python3 scripts/ci/fill-tiktoken-cache.py`, `uv sync --frozen` in `rag-sidecar`.

## Deferred

- The 09-08 normalizer and worker matcher do not exist on this base. The resolution check above re-implements the specified rules in a scratch script. Plan 09-29 (seeding through the product validator and probe) is the real proof.
- In prechunked mode `metadata.section` holds only the chunk's first heading (`firstHeading`), not the two-level path. Whether the key builder sees `["Tessel 3 …", "3.2 …"]` in prechunked mode is for plans 09-12 and 09-29 to settle. Ingest mode (markdown sections) gives the full path.

## Owner items

None.
