---
phase: 09-structure-time-reference-capabilities
plan: 16
status: complete
requirements: [CAP-09]
branch: exec/09-16
base: 7a877f146 (origin/exec/09-15, as dispatched; holds 09-02, 09-08, 09-10, 09-12, 09-13 and 09-15)
---

# 09-16 SUMMARY: cited units appended as marked reference context (CAP-09)

Executed on Opus, inline in the executor session (no sub-agent). No migration, hosted database, paid call, deploy, force-push or PR.
**Start commit:** `7a877f146dff967a66da4d35218bbaf633e6cd61` (fetched and checked against `origin/exec/09-15` before branching).

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 `reference_expand` after `expand_parents`, one marked unit appended | 8bc947f7d (4 of 6 failing on assertions) | 2f75f8093 |
| 2 second budget pass N9-3 to N9-5, presence rules, injection | c4a6eaa11 (6 of 17 failing on assertions) | 7358b0091 |
| 3 renderings, citations, voice/media/refused, eval trace | 67225bfa1 (cases only; see deviation 2) | none needed; sentinel re-pin with the SUMMARY commit |

## Names consumed (as found in the dependency SUMMARYs; no name differed)

- 09-02: `V2Config.referenceExpansion` (`'off' | 'on'`, already `'off'` unless `referenceKeys` is effective: warning `reference-expansion-needs-keys`); stage `reference_expand` in `OPTIONAL_STAGES` with `REFERENCE_STAGE_TIMEOUTS` (chat, embed, media 1000 ms; eval 60000 ms; voice none), disabled by `applyV2DisabledStages` while the switch is off.
- 09-08: `referenceKeysParams()` → `expansionTopResults` (N9-3, 3), `expansionMaxUnits` (N9-4, 3), `expansionTokenBudget` (N9-5, 800).
- 09-10: `rag_reference_cited(p_tenant_key, p_chunk_ids, p_limit, p_version_scope, p_effective_on, p_document_ids, p_chunking_override, p_identifiers_norm, p_access_keys, p_access_all)` returning `citing_chunk_id, cite_ordinal, match_kind, match_depth, doc_key, unit_path` and the hit columns (`chunk_id … dup_cluster_id, is_current, document_version`); 1 to 10 citing ids, 1 to 50 rows.
- 09-15 (fixed here, read by the eval route): the `reference_expand` record, the assemble count `referenced_tokens`, `ContextBlock.referencedBy`.

## Marker line (verbatim; plan 09-28 writes expansion items against it, plan 09-31 reads it)

```
[Referenced context, cited by <document name> / <section path>]
```

`<section path>` is the citing chunk's `metadata.section_path` (else its hit `sectionPath`) joined with ` > `; without one the line is `[Referenced context, cited by <document name>]`. Control characters and square brackets in the name or path become spaces. It is the first line of the appended block's text (so the plain, tagged and labelled renderings and the citation snapshot all hold it) and names no unit key, alias or pattern. Built by `referencedMarkerLine` in `src/lib/rag/references/expand.ts`. A fixed structural line, not a registry notice (index row 26); no language-pack, text or contract file changed.

## What was built

- `src/lib/rag/types.ts`: `ContextBlock.referencedBy?: { chunkId; documentId }` (the citing chunk), absent on retrieved blocks.
- `src/lib/rag/references/expand.ts` (new): `REFERENCE_CITED_RPC`, `CitedUnitRow`, `fetchCitedUnits` (tenant key from the minted scope, optional arguments only when set, `accessRpcArgs`, abort signal, `RetrievalBackendError` on an RPC error or a malformed row), `referencedMarkerLine`, `referencedUnitText`, `selectReferencedUnits` (pure: pool order, skips a present chunk or duplicate cluster, an unselected citing chunk and a unit that does not fit the room, keeps trying later ones, stops at `maxUnits`), type `ReferencedUnit`.
- `src/lib/rag/v2/stages/context.ts`:
  - `reference_expand` after `expand_parents`, only inside `config.v2.referenceExpansion === 'on' && profile ∈ {chat, embed, eval} && candidates.length > 0`. One `fetchCitedUnits` call with the first N9-3 candidate ids in rank order, `limit = min(50, 4 × N9-4)` (12), the context's access filter, `ctx.versionScope`, the effective-on date (`effectiveOnFor` + `evalReferenceNow` + `effectiveAsOf`, as `query.ts`) while effective dates are on, and the eval chunking override. Rows already among the candidates are dropped; the pool is ordered by the citing candidate's rank, then the RPC order. Counts `cited_rows`, `new_units`, `citing`. A skipped stage leaves the pool empty.
  - Appended documents' rows and chunk metadata are built from the cited rows (new ids only) and, while `RAG_VERSION_LABELS` is on, get their version columns through `fetchVersionColumns` (deviation 1).
  - Injection: with a pool, the retrieved candidates and the pool units go through `runInjectionStage` in one call; the retrieved survivors replace `candidates` and `budgetInput` as today; flagged pool units are dropped (`drop`) or moved after the clean ones (`downweight`, `flag`). With no pool the call is today's.
  - `assembleWithin`: after the retrieved selection and rendering, `room = min(N9-5, packBudget − retrieved usedTokens, documentBudget − retrieved rendering tokens)`; `selectReferencedUnits`; with a document budget, units are dropped from the last while the full rendering (labels and suggestion line included) is over it. `fitRendered` still measures the retrieved-only rendering (decision 2). The output's `kept`, `usedDocuments`, `relevantChunks` and the retrieved blocks are the retrieved-only ones.
  - Assemble counts `referenced_appended` and `referenced_tokens` only when the expansion produced a pool. The compress and labelled renders pass the same appended units, so they stay after the retrieved blocks with their text unchanged.
- `src/lib/rag/context/assemble.ts`: `AssembleInput.referencedUnits?` and `AssembleReferencedUnit`; each unit renders after every retrieved group as its own block (marker line, newline, sentinel-neutralized content), through the labeller and a wrap entry (flagged from the injection marks), with `referencedBy`; nothing is added to `usedDocuments`, `relevantChunks`, `kept` or the links section. Absent or empty: byte-identical output.

## Decisions (plan decisions 1 to 4 as written)

1. Marker line as above.
2. Room per attempt as above; `fitRendered` chooses from the retrieved-only rendering.
3. Pool order: citing rank, then RPC order; units that do not fit are skipped and later ones tried.
4. **Rollout limit (stated):** under an active LANG-11 rollout the cited units are read in the tenant's active chunking profile, because the context stage has no rollout override and `pipeline.ts` is not this plan's file; the eval request's chunking override is passed (`requestChunkingOverride(profile, retrievalOverrides, undefined)`).

## Deviations

1. **No `fetchAssemblyRows` call for appended units.** The cited rows already carry the document fields; v2 builds the retrieved rows from the hits the same way (`assemblyRowsFromHits`), so appended blocks get the same fields as retrieved ones (version columns added while labels are on). One fewer query; the uploader id is absent on both, as today.
2. **Task 3 needed no GREEN change.** Its cases (tagged entry and escaping, labelled and validated alias, marker content, voice/media/keys-off/refused, compress and suggestion line, eval trace) passed on the Task 1–2 code; they were committed as one test commit. Each would fail on the base (no `reference_expand`, no `referencedBy`).
3. **`p_document_ids` and `p_identifiers_norm` are not sent** (not in the plan's `fetchCitedUnits` signature): a request's document filter does not narrow appended units. Access, tenant, version scope and effective date do.
4. **Pre-existing environment fact:** `defaults-equal-phase54` failed 2 of its cases on the shallow clone (`commit_not_ancestor`, recorded commit `7417cc15f` unreadable); after `git fetch --deepen=3000 origin exec/09-15` all pass. Not caused by this plan.
5. **Sentinel re-pinned.** `tests/legacy-post-filter-sentinel.test.ts` pins the sha256 of the `filterCandidates`/`buildContext` bodies; the `referencedUnits` loop changed it. Following its own instruction, the differential, legacy post-filter and chat characterization tests were run (all pass) and the pin was updated to `d283db8f…2309` with a one-line note (a test file outside the plan's `files_modified`).

## Threat model

T-09-127 to T-09-134 mitigated as planned: one hop (one call, appended units never cite); 3 units / 800 tokens; injection on every appended unit with the configured action; sentinel neutralization and tagging escape (tested); `accessRpcArgs` on the call (tested); outside `candidates`, `kept`, `usedDocuments`, `relevantChunks` (tested, status and survivor counts equal); document budget respected (tested); refused requests and voice/media get no stage (tested); off identity (tested, both defaults-equal files, both smoke tiers).

## Gates run

| Gate | Result |
|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| vitest: reference-expand (26), context-stages, block-provenance, context-blocks-v2, injection-check-v2, document-budget, voice-budget, eval-route-reference | all pass |
| `npx vitest run` (full; `types.ts` changed) | 1190 files pass, 4 skipped; 23465 tests pass, 177 skipped; 1 failure, the `legacy-post-filter-sentinel` pin of the `buildContext` body (deviation 5), re-pinned → 21/21 pass |
| sentinel re-checks: `tests/legacy-post-filter.test.ts`, `tests/rag/characterize-chat.test.ts`, `node --import tsx --test tests/rag-assemble-differential.test.mts` | 26 pass, 1 skipped; 3 pass |
| `node --import tsx --test` defaults-equal phase9, phase54, phase53 | 47 pass, 0 fail (after deepening history, deviation 4) |
| `npm run test-rag -- --out eval/out/09-16 --gates-report-only false_refusal_rate` | PASS, `paired.all_zero` true |
| `npm run test-rag -- --fixture-mode ingest --out eval/out/09-16-ingest` | PASS, `paired.all_zero` true |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words | ok |
| `git diff --quiet 7a877f146..HEAD -- result.ts pipeline.ts rank.ts wrap.ts budget.ts` | exit 0 |
| `git diff --quiet 7a877f146..HEAD -- language-packs (both), src/lib/rag/lang, sidecar contracts` | exit 0 |

No new environment variable, migration, package or contract. `rank.ts` untouched (a parallel quick session owns it).
