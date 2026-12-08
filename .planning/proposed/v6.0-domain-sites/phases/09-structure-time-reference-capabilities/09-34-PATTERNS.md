# Phase 9, plan 09-34 (query-time dense scoring of superseded versions) - Pattern Map

**Mapped:** 2026-12-08
**Checkout read:** branch `plan/09-as-of-superseded` at `eb176efa`. Line numbers are of this checkout; re-check them after plan 09-24 or 09-16 merges.
**Input:** `09-34-RESEARCH.md` (recommendation adopted: option D, decorator `withVersionDense`, switch `RAG_VERSION_SCOPE_DENSE=off|query_time`, numbers file `config/rag/version-scope-dense.json`, an incomplete flag from the search output to `buildV2Result`, no migration).
**Files analyzed:** 36 new or modified files, grouped into 27 rows below.
**Analogs found:** 26 / 27 rows (one partial: no unit test calls `buildV2Result` directly, see section 4 and "No Analog Found").
**Tracked-source gate:** every analog path named here was checked with `git ls-files` in this session. No mirror path is used.
**Not run:** no test, no generator, no database (`node_modules` is not installed). Everything below was read, not executed.

Every excerpt and line number below was opened in this session unless it is tagged **(C)**, which means "taken from the research, not opened again here".

Where the code differs from what the research says, the difference is in "Corrections to the research" at the end. Read that section before planning: corrections 1, 2, 3 and 5 change the file list or a task.

Names of new objects are the research's proposals; the planner fixes them.

---

## File Classification

| # | New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|---|
| 1 | `src/lib/rag/v2/version-dense.ts` (new) | service (backend decorator) | request-response, transform | `withLexicalScoring`, `src/lib/rag/v2/stages/search.ts:427-443`; text rebuild `src/lib/rag/ingest/reembed/run.ts:163-189`; embedder `src/lib/rag/ingest/stages/embed-write.ts:120-139` | exact (composed) |
| 2 | `config/rag/version-scope-dense.json` (new) | config | file-I/O | `config/rag/reference-keys.json` (21 lines) | exact |
| 3 | loader of the numbers file (new; inside row 1's module or a sibling `version-dense-params.ts`) | config | file-I/O | `src/lib/rag/references/params.ts` (130 lines) | exact |
| 4 | `src/lib/rag/v2/stages/search.ts` (mod) | service | request-response | itself: lines 886-888 (outcome lists), 913 (wrapper line), 919-927 (detail codes), 1203-1221 (counts), 1306-1314 (status and detail), 1620-1630 (output) | exact |
| 5 | `src/lib/rag/v2/pipeline.ts` (mod) | service | request-response | itself, the `sourceRecheck` carry: lines 197, 549, 769 | exact |
| 6 | `src/lib/rag/v2/result.ts` (mod) | service | transform | itself: `BuildV2ResultInput.sourceRecheck` line 117, the refusal override 392-395, the identifier override 397-401 | exact |
| 7 | `src/lib/rag/deps.ts` (mod: one `RagDeps` member, one `readRagEnvInput` line) | config, provider | request-response | itself: `profileEmbedder` 46-47 and 275-280, `readRagEnvInput` 173-174 | exact |
| 8 | `src/lib/rag/config.ts` (mod) | config | transform | itself: `V2Config.referenceExpansion` 321-322, `RagEnvInput` 441-442, `parsePhase9Switches` 1470-1527, `memoKey` 1583-1586 | exact |
| 9 | `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (mod) | config | transform | the `RAG_REFERENCE_EXPANSION` lines (enum) and the `RAG_AS_OF_FILTER` lines in the same files | exact |
| 10 | `scripts/rag/env-manifest.json` (mod) | config | transform | entry `RAG_REFERENCE_EXPANSION`, lines 2097-2113 (enum with `options`) | exact |
| 11 | `config/rag/settings-classification.json` (mod) | config | transform | entry `RAG_VERSION_SCOPE`, lines 1065-1067 (the new name sorts right after it) | exact |
| 12 | `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts` (mod) | utility | transform | `tuning-params.ts:127`, `config-hash.ts:238` (`reference_expansion`) | exact |
| 13 | `eval/harness/run-config.mts` (mod, only if a run configuration sets the switch) | config | transform | `PHASE9_SWITCH_VALUES`, lines 178-185 | exact |
| 14 | `eval/config/rag-eval-env.json`, `src/lib/rag/config-gate/rag-affecting.generated.json`, generated region of `README_RAG_PIPELINE.md` (generated) | config | - | regenerate, section 6 | exact |
| 15 | `tests/rag-e2e/defaults-equal-phase54.test.mts` (mod, one map line) | test | - | itself, `LATER_PIN_ADDITIONS`, lines 55-69 | exact |
| 16 | `tests/rag-db/eval-v2-overlay.test.mts` (mod, only with row 13) | test | - | itself, title line 115 and sorted list from 116 | exact |
| 17 | `tests/rag/config.test.ts` (mod) | test | transform | itself: `PHASE9_V2_FIELDS` line 60, describe at 1863 | exact |
| 18 | `tests/rag/v2/python-core-seam.test.ts` (mod, one line) | test | - | itself, `CLASSIFIED_CONFIG_READS`, lines 720-733 | exact |
| 19 | `tests/ui/config-version-dense-switch.test.ts` (new) | test | request-response | `tests/ui/config-phase9-switches.test.ts` | exact |
| 20 | `tests/rag/v2/config-hash-version-dense.test.ts` (new) | test | transform | `tests/rag/v2/config-hash-phase9.test.ts` | exact |
| 21 | `tests/rag/v2/version-dense.test.ts` (new) | test | transform | `tests/rag/v2/search-as-of.test.ts` (fake backend), `tests/rag/fusion/helpers.ts` (`hit`) | role-match |
| 22 | `tests/rag/v2/search-version-dense.test.ts` (new) | test | request-response | `tests/rag/v2/search-as-of.test.ts` | exact |
| 23 | `tests/rag/v2/version-dense-result.test.ts` (new) | test | request-response | `tests/rag/v2/refusal-routing.test.ts:178-302` (through `runRetrieval`) | role-match |
| 24 | `tests/rag-db/version-dense-e2e.test.mts` (new) | test | request-response, CRUD | `tests/rag-db/embed-version-scope.test.mts` | exact |
| 25 | loader test for the numbers file (new; a block of row 21 or its own file) | test | transform | the `setReferenceKeysParamsForTests` users, for example `tests/rag/v2/reference-leg.test.ts` | role-match |
| 26 | `scripts/ci/identifier-domain-words.json` | config | - | not touched: its `scan` list names `src/lib/rag/references`, not `src/lib/rag/v2` | n/a |
| 27 | `AGENTS.md`, `tests/rag/agents-guide.test.ts` | docs | - | not edited by this plan (owner: 09-32); section 8 says where the bullet goes | n/a |

---

## Pattern Assignments

### 1. `src/lib/rag/v2/version-dense.ts` (new: decorator, text rebuild, cosine, merge)

**1a. Wrapper shape and outcome list.** Analog: `src/lib/rag/v2/stages/search.ts:427-443`.

```typescript
function withLexicalScoring(
  backend: RetrievalBackend,
  scoring: LexicalScoringRequest,
  outcomes: LexicalScoringOutcome[],
  dfOutcomes: LexicalDfOutcome[],
): RetrievalBackend {
  const wrapped = Object.create(backend) as RetrievalBackend;
  Object.defineProperty(wrapped, 'search', {
    value: async (req: Parameters<RetrievalBackend['search']>[0]) => {
      const legs = await backend.search({ ...req, lexicalScoring: scoring });
      if (legs.meta?.lexicalScoring) outcomes.push(legs.meta.lexicalScoring);
      if (legs.meta?.lexicalDfMode) dfOutcomes.push(legs.meta.lexicalDfMode);
      return legs;
    },
  });
  return wrapped;
}
```

- Copy: `Object.create(backend)` plus `defineProperty('search')`, so `id`, `capabilities`, `searchTranslations`, `health`, `isReady` stay the backend's own; the caller-owned outcome array pushed once per call; the "worst outcome wins" reducer next to it (`lexicalScoringCode`, `search.ts:446-450`).
- Change: the new wrapper edits the returned legs instead of the request. It is exported (the analog is module-private) because it lives in its own file and has a unit test.
- The request it reads (`src/lib/rag/backend/types.ts:84-105`): `scope`, `embeddingProfileId`, `denseVector: number[] | null`, `denseLimit`, `lexicalLimit`, `versionScope?`, `signal`. The rows it reads (`types.ts:62-82`): `chunkId`, `content`, `sectionPath`, `docType`, `similarity: number | null`, `isCurrent?: boolean`, `rank`.
- Pass-through cases already visible in the callers: the `term:0` call sends `denseLimit: 0` and no vector (`search.ts:983-996`); binding legs send a scoped profile and `lexicalLimit: 0` (test predicate `req.lexicalLimit === 0`, `tests/rag/v2/search-as-of.test.ts:145`).
- The serving profile id the wrapper compares with: `embedding.profile?.id ?? LEGACY_PROFILE.id` (`search.ts:970`; `LEGACY_PROFILE` is imported at `search.ts:21`).

**1b. Deadline inside the search stage.** Analog: `search.ts:310-311` and `934-938`.

```typescript
/** Keeps a binding leg's backend call inside the search stage budget so a slow leg can never time the stage out. */
const BINDING_STAGE_MARGIN_MS = 10;
...
const searchSpec = spec('search', 'throw');
const bindingTimeoutMs = Math.max(
  1,
  Math.min(config.v2.domainEmbeddings.timeoutMs, searchSpec.timeoutMs - BINDING_STAGE_MARGIN_MS),
);
```

- Copy: `Math.max(1, Math.min(<own deadline>, searchSpec.timeoutMs - BINDING_STAGE_MARGIN_MS))`. The search stage is `spec('search', 'throw')`: a stage timeout fails the request, so the wrapper's deadline must end first. Search timeout: `search: 15000` (`src/lib/rag/config.ts:67`, table `LEGACY_STANDARD`).
- Change: the first operand is `deadline_ms` of the numbers file, not a config field. `BINDING_STAGE_MARGIN_MS` is module-private; the wiring site computes the number and hands it to the wrapper (no export needed).

**1c. The text that is embedded.** Analogs: `src/lib/rag/ingest/reembed/run.ts:163-178` and `184-189`, `src/lib/rag/ingest/text/embedding-text.ts:24-31` and `61-68`.

```typescript
export function embeddingTextOf(chunk: ReembedChunk, warnings: Set<string>, attributeHeader?: string | null): string {
  let header = '';
  if (chunk.docType) {
    try {
      header = templateHeaderFor(getProcessingProfile(chunk.docType as DocType).embedding_text_template, chunk.templateRow);
    } catch {
      warnings.add('unknown_doc_type');
    }
  }
  return buildEmbeddingText({
    section_path: chunk.sectionPath,
    content: chunk.content,
    template_header: header,
    ...(attributeHeader !== undefined && attributeHeader !== null ? { attribute_header: attributeHeader } : {}),
  });
}
export function inStepHeaders(db: RpcClient, chunks: ReadonlyArray<{ id: string; tenantKey: string }>, signal: AbortSignal): Promise<Map<string, string>>
```

- `ReembedChunk` (`src/lib/rag/ingest/writer.ts:859-869`) is `{ id, documentId, tenantKey, content, sectionPath, chunkKind, docType, templateRow, hasGap }`. A `RankedHit` has no `templateRow` and no `tenantKey` (correction 1).
- Copy: the call order of `processBatch` (`run.ts:354-363`): read headers once for the batch, then `chunks.map((chunk) => embeddingTextOf(chunk, warnings, headers.get(chunk.id)))`, then one `embedDocuments` call.
- Change: build the `ReembedChunk` from the hit (`id: hit.chunkId`, `tenantKey: scopeKey(req.scope)` from `src/lib/rag/tenant/scope.ts:87`, `templateRow: {}`), or call `buildEmbeddingText` directly with the same three fields. Before either, test the header template yourself: `getProcessingProfile(docType).embedding_text_template?.header` set means "unscorable, count it". `templateHeaderFor` returns `''` on an empty row without any signal, so the helper cannot tell you.
- `inStepHeaders` goes to `chunkHeadersFor` (`src/lib/rag/ingest/attributes/header.ts:377-399`): no call while `RAG_ATTRIBUTE_HEADER` is effectively off; it reads the ingest config for the switch and defaults `db` to the ingest deps, so pass `db` explicitly (the search stage's `requireAdminSearchClient(getRagDeps())`, `search.ts:485`, is an `RpcClient`). A failed read throws `attribute_header_read_failed`; treat it as a scoring failure, as `run.ts:359-362` does.
- A `v2` module importing from `ingest/` has precedent: `src/lib/rag/v2/stages/context.ts:21` (`../../ingest/text/tokens`), `src/lib/rag/v2/readiness.ts:4`.

**1d. The document embedder and its checks.** Analog: `src/lib/rag/ingest/stages/embed-write.ts:120-139` (shape check at 103-105).

```typescript
async function embedForTarget(ctx: StageContext, target: EmbeddingTarget, texts: string[]): Promise<TargetVectors> {
  const { profile } = target;
  try {
    if (profile.storage === 'legacy_column') {
      if (ctx.config.pipeline === 'unified' || ctx.config.embeddingProfiles === 'on') assertProviderFits(profile);
      const vectors = await ctx.deps.embedDocuments(texts, { signal: ctx.signal });
      assertShape(profile, vectors, texts.length);
      return { vectors, host: null };
    }
    assertProviderFits(profile);
    const output = await getEmbeddingProviderFor(profile.provider, profile.model).embedDocuments(texts, { dims: profile.dims, signal: ctx.signal });
    if (canonicalModelId(output.model) !== canonicalModelId(profile.model)) throw new TargetFailure('embedding_profile_mismatch');
    assertShape(profile, output.vectors, texts.length);
    return { vectors: output.vectors, host: output.host };
  }
```

- Copy: the two branches (legacy column: `embedBatch(texts, { signal })`, `src/lib/rag/embeddings/openai.ts:28-42`, batches of 100, wired as `embedDocuments` in `src/lib/rag/ingest/deps.ts:25`; any other profile: the profile's provider with `{ dims, signal }`), the model check with `canonicalModelId`, the count-and-length check (`vectors.length !== count || vector.length !== profile.dims`).
- Change: the profile is `QueryEmbedding.profile` of the request (`src/lib/rag/embeddings/query-embedding.ts:14-18`; `null` while profiles are off, which is the legacy branch). `TargetFailure`, `assertShape` and `assertProviderFits` are private to the ingest stage: do not import them; a mismatch is one more "failed" outcome of the wrapper. The call goes through the new `RagDeps` member (section 5), never directly.

**1e. Cosine.** One exported helper exists: `src/lib/rag/embeddings/verify-route.ts:59-70`.

```typescript
export function cosine(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length || a.length === 0) return Number.NaN;
  ...
  return na === 0 || nb === 0 ? Number.NaN : dot / Math.sqrt(na * nb);
}
```

- Use it (import from `../embeddings/verify-route`). It returns `NaN` for a length mismatch or a zero vector: such a row stays unscored and is counted, it is never merged (the floor skips non-finite values, but the dense sort must not see one).
- Other cosine functions are module-private and must not be copied: `src/lib/rag/monitor/kmeans.ts:46`, `src/lib/rag/sync/stores/fake.ts:36`, `eval/harness/fake-reranker.mts:14`.
- SQL computes `1 - (embedding <=> query)`; the helper is the same quantity in doubles. Tests compare with a tolerance.

**1f. Merge order.** No code analog; the rule is the SQL order `ORDER BY dist + 0, hid` **(C)** (`supabase/migrations/1043_lexical_gather_bounded.sql:405`): similarity descending, then chunk id ascending, cut to `req.denseLimit`, ranks renumbered from 1. Hit literals in tests: `hit(chunkId, overrides)` from `tests/rag/fusion/helpers.ts:4-27`.

---

### 2 and 3. `config/rag/version-scope-dense.json` and its loader

Analogs: `config/rag/reference-keys.json`, `src/lib/rag/references/params.ts`.

```json
{
  "schema_version": 1,
  "ref_list_weight": 2.0,
  ...
  "resolve_deadline_ms": 1000,
  "build_deadline_ms": 3000
}
```

```typescript
import rawParams from '../../../../config/rag/reference-keys.json';
export class ReferenceKeysConfigError extends Error { /* message prefixed with the file name */ }
const INTEGER_BOUNDS = { ..., resolve_deadline_ms: [100, 5000], build_deadline_ms: [100, 30000] } as const;
export function parseReferenceKeysParams(raw: unknown): ReferenceKeysParams   // unknown key, missing key, schema_version !== 1, bounds
export function referenceKeysParams(): ReferenceKeysParams                    // memoised
export function referenceKeysParamsVersion(): string                          // sha256 of canonicalJson(raw)
export function setReferenceKeysParamsForTests(raw: unknown | null): void
```

- Copy: numbers only, snake_case keys, `schema_version: 1`; static JSON import; one `INTEGER_BOUNDS` table and `boundedInt`; refusal of unknown and missing keys; `Object.freeze` on a camelCase result; the memo and the test hook; an invalid file throws (a configuration error, not a fallback).
- Change: two keys, `max_texts_per_request` (research proposal 150) and `deadline_ms` (research proposal 3000). The bounds are the planner's; the deadline bound must stay below the search stage timeout (15,000 ms). The relative import is the analog's unchanged for a file directly under `src/lib/rag/v2/` (same depth as `src/lib/rag/references/`): `'../../../../config/rag/version-scope-dense.json'`.
- The `...ParamsVersion()` export is needed only if the numbers join the config hash. The research puts one key in the tuning block and nothing else; then drop the version function.
- Both numbers must be registered in `09-GATES.md` by the planning pass before the first run (research open question 4); the plan itself may not edit that file.

---

### 3 (brief item). The wiring in `src/lib/rag/v2/stages/search.ts`

All of the following are inside `runSearchStages` (starts at line 830).

| What | Lines today | Note |
|---|---|---|
| `versionStateFor` (builds `LegVersionState`) | 844-865; `versionState` at 866 | `anyHistoryScope: historyScope ?? variantHistoryScope` at 858 |
| `LegVersionState` type | 360-367 | exported |
| Outcome arrays of the lexical-scoring wrapper | 886-888 (`scoringOutcomes`, `dfOutcomes`, `scoringCode`) | declared outside `runLegs` |
| `runLegs(identifiersNorm, legCodes, state)` | 898; destructures `anyHistoryScope` at 899 | called twice: 1482 and, on the identifier fallback, 1486 |
| Backend route | 902-912 | a history scope is routed to pgvector by `backendForRequest` |
| **The wrapper line** | **913** | `const backend = scoring ? withLexicalScoring(route.backend, scoring, scoringOutcomes, dfOutcomes) : route.backend;` |
| Detail codes | 919-927 (`versionCodes`); `SUPERSEDED_DENSE_UNAVAILABLE` at 923, constant at 378 | the new code is one more entry; 923 stays (rule G9-B-4 reads it) |
| `versionDegraded` | 928 | `route.reason === 'backend_field_unsupported'` |
| `searchSpec`, margin | 934-938 | section 1b |
| Counts | 1203-1221 (`searchCounts`); `superseded` at 1218 | 1218 is keyed on `historyScope`, not `anyHistoryScope` |
| `extraFailed`, `extraDetail` | 1228-1238 | binding, translation and soft-leg failures |
| `hasVersionCodes` | 1239 | true whenever a version code is present |
| ICU-unavailable branch (records `degraded` by hand) | 1251-1293 | lexical is skipped there, so there is nothing to score; add the code list entry only if the planner wants symmetry |
| Stage status and detail | 1306-1314 | below |
| As-of check | 1592-1605 | unchanged; runs after the cap |
| Return value | 1620-1630 | section 4 |

Wiring line, shape of the change (the research's proposal, verified against line 913):

```typescript
const scored = scoring ? withLexicalScoring(route.backend, scoring, scoringOutcomes, dfOutcomes) : route.backend;
const backend = config.v2.versionScopeDense === 'query_time' && anyHistoryScope
  ? withVersionDense(scored, { /* serving profile, memo, numbers, deadline, outcomes */ })
  : scored;
```

- With the switch off `backend` is the object of today's expression: no call, no record, no code, no count.
- The per-request memo and the outcome list must be declared where `scoringOutcomes` is (886-887), not inside `runLegs`: `runLegs` runs a second time on the identifier fallback (1486) and plan 09-24 adds a rerun; a memo inside it would embed twice.
- Every consumer already takes `backend`: binding legs (943), translation legs (965), the term leg (985), the delegate port (1049), the soft attribute search. No other line changes for the wiring.

How the stage is marked `degraded` today (the two precedents), `search.ts:1306-1314`:

```typescript
...(bindings || translations || hasVersionCodes || dictionaryDetailOn || attributeActive || externalChoice || scoring
  ? {
      // D-19, D-30: a dropped binding or translation leg degrades the stage; the original legs and the answer continue.
      // D-12: a backend that cannot serve the version scope is replaced by pgvector and degrades the stage too.
      status: (value) => (extraFailed(value) || versionDegraded || selection().degraded ? 'degraded' : 'ok'),
      detail: (value) => joinDetail([extraDetail(value), ...versionCodes, ...backendCodes(), scoringCode()]),
    }
  : {}),
```

- Binding-leg failure: `extraFailed` (1228-1231) reads `value.domain.failures.length > 0`; the code comes from `bindingFailureDetail` inside `extraDetail`.
- Version route: `versionDegraded` (928), code `BACKEND_FIELD_UNSUPPORTED` in `versionCodes` (924).
- The as-of check failure is **not** a precedent here: it degrades its own stage record (`source_recheck`, `src/lib/rag/retrieval/as-of-check.ts`), not `search`. The same-file pattern for "a helper stage failed" is `runIdentifierResolve` (`search.ts:1672-1676`: `status: (value) => (value.ok ? 'ok' : 'degraded')`, fixed detail code `IDENTIFIER_RESOLVE_FAILED`).
- Copy: add one operand to the `status` expression (a closure over the wrapper's outcome list, read at record time, exactly as `selection().degraded` is) and one entry to the `detail` join. The object is already attached under a history scope, because `SUPERSEDED_DENSE_UNAVAILABLE` makes `hasVersionCodes` true; the condition at 1306 needs no new operand.
- The detail code is computed after the legs ran, so it cannot sit in `versionCodes` (built at 919, before the search). Use a function, as `scoringCode()` (888) and `backendCodes()` (1241) are.
- Counts: spread new keys into `searchCounts` beside `superseded` (1218). Counts carry numbers only; no text, no chunk id.
- New code constants go beside `SUPERSEDED_DENSE_UNAVAILABLE` (378), exported, snake_case strings.

---

### 4. The incomplete flag: search output to `buildV2Result`

**Current output type**, `search.ts:313-328`:

```typescript
export interface SearchStagesOutput {
  fusedHits: FusedHit[];
  dedupeCounts: DedupeCounts;
  versionScope: VersionScope;
  tableRows?: ReadonlyMap<string, TableRowAttachment>;
  identifiers?: SearchIdentifiers;
  searchesCounted?: number;
  filterRetries?: VariantFilterRetry[];
  /** Set only when the source_recheck stage completed (D-46). */
  sourceRecheck?: SourceRecheckMarker;
}
```

The pipeline's variable is typed `PythonRetrievalCoreOutput = SearchStagesOutput & { pythonRank?: PythonRankServed }` (`src/lib/rag/v2/python-core.ts:551`), so a new optional member reaches the pipeline with no change in `python-core.ts`. The Python arm never sets it: a non-current scope is refused there with `version_scope` **(C)**.

**Closest precedent of a value carried the same way: `sourceRecheck`.** Four touch points:

| Step | Line |
|---|---|
| Set on the output, only when present | `search.ts:1623` (conditional spread in the return at 1620-1630) |
| Declared in the pipeline closure | `pipeline.ts:197` (`let sourceRecheck: RetrievalResult['sourceRecheck'];`) |
| Read from the search output | `pipeline.ts:549` (`sourceRecheck = search.sourceRecheck;`, right after `searchesCounted = search.searchesCounted;` at 548) |
| Passed to the result builder | `pipeline.ts:769` (`...(sourceRecheck ? { sourceRecheck } : {}),`) inside the call at 736-772 |
| Declared on the builder input | `result.ts:117` (`sourceRecheck?: { checked: number; dropped: number };`) |

- Copy: the optional member with a one-line doc comment, the conditional spread on both sides (absent when not set, so a result with the switch off is the same object shape as today), the `let` in the closure.
- Change: `pipeline.ts` gets three small edits (declare, read, pass), not one (correction 2). All three sit beside the `sourceRecheck` lines; plan 09-24 edits the same file near the search call, so the hot-file order must be declared.

**The status rule**, `result.ts:379-401`:

```typescript
const derived = assembleDisabledStatus(records, deriveStatus(statusRecords(records, survivors, layerTranslate), survivors), assemblyWeight);
...
if (refusal?.decision === 'refuse') {
  status = 'empty';
  reason = refusedReason(refusal);
}

const identifiers = ctx.identifiers;
if (ctx.identifierRefusal && identifiers?.notFound) {
  status = 'empty';
  reason = IDENTIFIER_NOT_FOUND;
}
```

- `deriveStatus` (`src/lib/rag/pipeline.ts:258-266`): any `error`, `timeout` or `aborted` record gives `error`; any `skipped` or `degraded` record gives `degraded`; then `empty` with no survivor; else `ok`. So with the search record `degraded`, `derived` is already `degraded`; lines 392-395 then overwrite it. The flag changes only that block.
- Copy: the shape of the two override blocks (a guarded assignment of `status` and `reason`); a fixed snake_case reason string exported beside `IDENTIFIER_NOT_FOUND` (`result.ts:62`).
- Change: when the flag is set, the refusal block assigns `degraded` and the new reason instead of `empty`. `resolveCandidates` (341-350) is untouched: candidates are still emptied on a refusal, so the routes see `degraded` with no used document and answer "knowledge base temporarily unavailable" in strict mode **(C)**.
- Keep the block order: the identifier override (397-401) runs after and still wins.
- Existing test that pins the rule the flag makes an exception to, and must keep passing unchanged: `tests/rag/v2/refusal-routing.test.ts:288-302` ("refuse beats degraded when analyze was skipped": `status` is `empty`, reason `below_similarity_floor`). The exception applies only when the flag is set, never for a degraded stage in general.
- No test calls `buildV2Result` directly (grep over `tests/`: no match). The status tests go through `runRetrieval` with a fake backend and `installDeps` (section 7c).

---

### 5. `RagDeps` member for the document embedder

Analog: `src/lib/rag/deps.ts:42-51` (interface), `275-287` (defaults), `341-343` (test hook).

```typescript
export interface RagDeps {
  adminClient: () => SupabaseClient | null;
  embedder: (text: string, opts: { signal: AbortSignal }) => Promise<number[]>;
  /** Used for a non-legacy active profile only: the profile's provider embeds the query at the profile's dims. */
  profileEmbedder: (text: string, opts: { signal: AbortSignal; profile: EmbeddingProfile }) => Promise<ProfileQueryEmbedding>;
  profileBatchEmbedder?: (texts: string[], opts: { signal: AbortSignal; profile: EmbeddingProfile }) => Promise<ProfileQueryEmbedding[] | null>;
...
const defaults: RagDeps = {
  embedder: embedText,
  profileEmbedder: async (text, { signal, profile }) => {
    const output = await getEmbeddingProviderFor(profile.provider, profile.model).embedQuery(text, { dims: profile.dims, signal });
    const vector = output.vectors[0];
    if (!vector) throw new EmbeddingProfileMismatch('dims', 0, profile.dims);
    return { vector, model: output.model };
  },
...
export function setRagDepsForTests(partial: Partial<RagDeps>): void {
  overrides = { ...overrides, ...partial };
}
```

- Copy: one member with a one-line doc comment; a default that calls the real provider; the reported `model` returned so the caller can compare it (as `ProfileQueryEmbedding` does). `getRagDeps()` merges defaults and overrides on each call (337-339), so the wrapper reads the member at call time.
- Change: document side (`embedDocuments`, and `embedBatch` for `profile: null` or a `legacy_column` profile), an array in and an array out, `profile: EmbeddingProfile | null` in the options. Whether the member is required or optional (`profileBatchEmbedder` is optional) is the planner's; required is simpler because every test double then goes through `installDeps`.
- `deps.ts` already imports `embedText` and `getEmbeddingProviderFor`; `embedBatch` is in the same module as `embedText` (`src/lib/rag/embeddings/openai.ts`). `scripts/ci/check-rag-boundary.mjs:502` lists `embedBatch` among the bindings that may not be used outside `src/lib/rag`; inside it is allowed (research assumption A7 still needs the check to be run).
- Test helpers, `tests/rag/helpers/pipeline-fakes.ts`: `fakeEmbedder(options)` (136-160) returns `{ embedder, signals }` with `delayMs` and `fail` options (81-84); `installDeps(partial)` (202-207) forwards any `Partial<RagDeps>` to `setRagDepsForTests`, so a new member needs **no helper change**; `uninstallDeps()` (209-212). A fake document embedder for unit tests is a local function in the test file with the same two options (delay for the deadline case, fail for the failure case) and a `calls` array of the texts it received (the isolation tests assert on it).

---

### 6. The switch in every config location

Two analogs are used: `RAG_AS_OF_FILTER` (same prerequisite, an effective `RAG_VERSION_SCOPE`) and `RAG_REFERENCE_EXPANSION` (same type, an enum read with `parseNamedChoice`). Where both exist, copy the **enum** line for the syntax and the as-of line for the prerequisite.

| # | File | `RAG_AS_OF_FILTER` | `RAG_REFERENCE_EXPANSION` (enum) | Research said | Verdict |
|---|---|---|---|---|---|
| 1 | `scripts/init-env.js` | help 660, label 661, value 662 | 657-659 | 662 | right |
| 2 | `src/lib/env.ts` | 211 | 210 | 211 | right |
| 3 | `scripts/config-server.js` | 689, 1780, 2359 | 688, 1779, 2358 | 689, 1780, 2359 | right |
| 4 | `scripts/rag/env-manifest.json` | 2115-2128 | 2097-2113 (`"type": "enum"`, `"options"`) | 2116-2128 | right (2116 is the name line) |
| 5 | `config/rag/settings-classification.json` | 24-27 | 765-768 | 25 | right; the file is sorted by name, so the new entry goes after `RAG_VERSION_SCOPE` (1065-1068), before `RAG_VOICE_TOKEN_SECRET` (1070) |
| 6 | `eval/config/rag-eval-env.json` (generated) | 10 | 175 | generator | right; sorted, new line after 244 |
| 7 | `src/lib/rag/config-gate/rag-affecting.generated.json` (generated) | 38 | 193 | generator | right; sorted, new line after 250 |
| 8 | `README_RAG_PIPELINE.md` (generated region) | 181 | 205 | generator | right |
| 9a | `src/lib/rag/config.ts`, `V2Config` | 323-324 | 321-322 | named, no line | field goes after `asOfPropose` (326) |
| 9b | `config.ts`, `RagEnvInput` | 442 | 441 | named | - |
| 9c | `config.ts`, `Phase9Switches` and `parsePhase9Switches` | 1470; 1495-1502; return 1521-1526 | 1487-1493; 1523 | named | - |
| 9d | `config.ts`, `memoKey` | 1585 | 1584 | named | - |
| 9e | `config.ts`, where the parser is called | 1743 | - | not named | the spread at 1743 picks up a new field of `Phase9Switches` with no edit |
| 10 | `src/lib/rag/deps.ts`, `readRagEnvInput` | 174 | 173 | 174 | right |
| 11a | `src/lib/rag/v2/tuning-params.ts` | 125 | 127 | 119-128 | right |
| 11b | `src/lib/rag/v2/config-hash.ts` | 236 (doc comment 233-235) | 238 | named | - |
| 12 | `eval/harness/run-config.mts` | 182 | 181; map at 179-185; comment 178 ("the five ... switches") | 182 | right; the comment's count changes with a sixth entry |
| 13 | `tests/rag-e2e/defaults-equal-phase54.test.mts` | 56 | 63; map 55-69, sorted, each line with a trailing plan comment | 56 | right; the new line sorts after `RAG_SECTION_PATH_FIT` (68) |
| 14 | `tests/rag-db/eval-v2-overlay.test.mts` | 119 | 190; title at 115 says "the five Phase 9 switches" | 119 | right, incomplete: the title text changes too; the new name sorts between 226 and 227 |
| 15 | `tests/ui/config-phase9-switches.test.ts` | 28 | 27 | 28 | right |
| 16a | `tests/rag/config.test.ts` | cases 1897-1922 | cases 1874-1895 (the enum template) | named | incomplete, correction 3: `PHASE9_V2_FIELDS` at line 60 must name the new field |
| 16b | `tests/rag/v2/config-hash-phase9.test.ts` | 72, 84, 97 | 71, 83, 96; pinned literals 15-16 | named | right |
| 17 | `tests/rag/v2/python-core-seam.test.ts` | 723 | - | 720-730 | right (map spans 720-733; the assertion is 764-765) |

Also checked: `src/lib/rag/types.ts` has no line for either analog (research assumption A6 holds). `tests/lib/rag-settings-hash.test.ts:35` holds one row for `RAG_REFERENCE_KEYS` only, a bool; no enum row exists there, so nothing to copy; run it.

**Excerpts to copy.**

`scripts/init-env.js:657-659` (help line with `(needs ...)` and the values, label line, value line; under the `# RAG: Retrieval` banner, after `RAG_AS_OF_PROPOSE=false` at 665):

```
# Add the units a resolved reference points to as one more retrieval list (needs RAG_REFERENCE_KEYS=true): off | on
# Reference expansion
RAG_REFERENCE_EXPANSION=off
```

`scripts/config-server.js`, the three template forms:

```
688:  ${fullValues.RAG_REFERENCE_EXPANSION !== undefined ? `RAG_REFERENCE_EXPANSION=${fullValues.RAG_REFERENCE_EXPANSION}` : 'RAG_REFERENCE_EXPANSION=off'}
1779: RAG_REFERENCE_EXPANSION=${getEnvValue('RAG_REFERENCE_EXPANSION') || 'off'}
2358: RAG_REFERENCE_EXPANSION=${getEnvValue('RAG_REFERENCE_EXPANSION') || 'off'}
```

`scripts/rag/env-manifest.json:2097-2113`:

```json
{
  "name": "RAG_REFERENCE_EXPANSION",
  "status": "managed",
  "knownGaps": [],
  "ragAffecting": true,
  "group": "retrieval",
  "label": "Reference expansion",
  "type": "enum",
  "options": ["off", "on"],
  "requires": ["RAG_REFERENCE_KEYS=true"],
  "default": "off",
  "help": "Adds the units a resolved reference points to as one more retrieval list. Off by default; needs RAG_REFERENCE_KEYS=true."
}
```

Change: `"options": ["off", "query_time"]`, `"requires": ["RAG_VERSION_SCOPE=true"]`, one neutral help line with no newline (the UI test asserts `help.includes('\n') === false`, `tests/ui/config-phase9-switches.test.ts:57`).

`src/lib/rag/config.ts:1487-1493` and `1495-1502` (the reader: enum syntax from the first, prerequisite from the second):

```typescript
const expansionRequested = parseNamedChoice('RAG_REFERENCE_EXPANSION', env.RAG_REFERENCE_EXPANSION, ['off', 'on'] as const, 'off', warnings);
if (expansionRequested === 'on' && !referenceKeys) {
  problem(warnings, 'reference-expansion-needs-keys', 'RAG_REFERENCE_EXPANSION needs an effective RAG_REFERENCE_KEYS=true; expansion stays off', {
    RAG_REFERENCE_EXPANSION: 'on',
    RAG_REFERENCE_KEYS: raw(env.RAG_REFERENCE_KEYS, 'false'),
  });
}
...
const asOfRequested = parseBooleanSwitch(env.RAG_AS_OF_FILTER, false, 'as-of-filter', warnings);
if (asOfRequested && !tuning.versionScope) {
  problem(warnings, 'as-of-filter-needs-version-scope', 'RAG_AS_OF_FILTER needs an effective RAG_VERSION_SCOPE=true; the as-of filter stays off', {
    RAG_AS_OF_FILTER: 'true',
    RAG_VERSION_SCOPE: raw(env.RAG_VERSION_SCOPE, 'false'),
  });
}
```

- Copy: `parseNamedChoice(name, raw, allowed, fallback, warnings)` (`config.ts:675`); one `problem(...)` with a kebab-case code and both variable names in the message; the effective value in the returned object (`referenceExpansion: referenceKeys ? expansionRequested : 'off'`, 1523); the `Pick` type at 1470 widened by the new field. `tuning.versionScope` is the effective version scope and is already a parameter (1476).
- `V2Config` doc comment style (321-322): `/** Phase 9 D-19: effective; 'on' only with RAG_REFERENCE_EXPANSION=on and an effective referenceKeys. */`.

Hash key, `tuning-params.ts:127` and `config-hash.ts:238`:

```typescript
...(v2.referenceExpansion === 'on' ? { reference_expansion: 'on' as const } : {}),
```
```typescript
reference_expansion?: 'on';
```

Change: key `version_scope_dense`, value `'query_time'`, present only at the effective non-default value.

`tests/rag/v2/python-core-seam.test.ts:720-733` and `764-765`:

```typescript
const CLASSIFIED_CONFIG_READS: Record<string, string> = {
  ...
  'config.v2.asOfFilter': 'an as-of ask, honoured or ignored, is refused: version_scope',
  ...
};
...
const reads = new Set([...runSearchStagesBody().matchAll(/config\.[A-Za-z0-9_.]+/g)].map((match) => match[0].replace(/\.+$/, '')));
expect([...reads].sort()).toEqual(Object.keys(CLASSIFIED_CONFIG_READS).sort());
```

- The test reads the **source text** of `runSearchStages` (from its `export async function` line to the first line that is exactly `}`). Writing `config.v2.versionScopeDense` anywhere in that body, a comment included, needs the map line; the suggested disposition text follows the as-of line (a non-current scope is refused: `version_scope`).
- The same file asserts `SearchStagesInput` has exactly 27 members (line 747) and that each has a disposition. The decorator needs no new input member (it reads `getRagDeps()` and the request's `embedding`); do not add one.

**Generator commands** (each verified to exist; none was run):

| Generated file | Command | Evidence |
|---|---|---|
| `eval/config/rag-eval-env.json` | `npx tsx eval/harness/eval-env.mts --write` (check: `--check`) | `eval/harness/eval-env.mts:49, 55, 61` |
| `src/lib/rag/config-gate/rag-affecting.generated.json` | `node scripts/check-config.mjs --write-rag-affecting` | `scripts/check-config.mjs:24, 653` |
| generated region of `README_RAG_PIPELINE.md` | `node scripts/rag/gen-pipeline-doc.mjs` (check: `--check`) | `scripts/rag/gen-pipeline-doc.mjs:3, 109` |

Order: edit `scripts/init-env.js` and the manifest first; the eval pin is derived from `init-env.js` (the drift message at `eval-env.mts:61` says so).

**Ownership.** `09-PLAN-INDEX.md` line 15: "Only plan 09-02 edits the config sync set." This plan needs a second-owner entry in the hot-file table (line 207 of the index lists the set). The research says the same (Part 7).

---

### 7. Tests

**7a. Unit, the search stage: `tests/rag/v2/search-version-dense.test.ts`.** Analog: `tests/rag/v2/search-as-of.test.ts`.

```typescript
const scope = mintScope('single', null, null);
const BASE = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true' };
const ON = { ...BASE, RAG_AS_OF_FILTER: 'true' };

function harness(env: Record<string, string>, options: HarnessOptions = {}): Harness {
  const requests: BackendSearchRequest[] = [];
  const legs: BackendLegs = {
    dense: [hit('shared', { rank: 1, similarity: 0.8 })],
    lexical: [hit('shared', { rank: 1, lexicalScore: 1 }), hit('older', { rank: 2, lexicalScore: 0.9, isCurrent: false, documentVersion: 1 })],
  };
  const backend: RetrievalBackend = {
    id: options.capable === false ? 'qdrant' : 'pgvector',
    ...(options.capable === false ? {} : { capabilities: { versionScope: true, identifierFilter: true } }),
    search: async (req) => { requests.push(req); return legs; },
    ...
  };
  installDeps({ embedder: fakeEmbedder().embedder, adminClient: adminWithRpc(rpc, fakeAssemblyAdmin()), ragEnv: () => env });
  setRetrievalBackendForTests(backend);
```

- Copy: the file layout (lines 1-34 imports and `config(env)`; `harness` 48-97; `run` 107-143 calling `runSearchStages` directly with `embedding: { vector: [0.1, 0.2], profile: null }` and a real `createTraceCollector`; the reset block 150-166; `detailCodes` 147, which splits the detail on `;`). The fixture already has the row this plan is about: `hit('older', { isCurrent: false })` in the lexical leg only.
- Copy the degraded assertion from line 328-334 (`expect(search?.status).toBe('degraded')`) and the "codes in the detail" case at 302.
- Change: `installDeps` also gets the new document-embedder member (a local fake that records the texts). Cases the research lists: off gives the same `requests` and the same detail string; on adds the code and counts; a failing or slow embedder gives `degraded` and unchanged legs; the output carries the flag; `ref:0`-only, `exact_id` and `table:0` rows untouched; query layer on (pass `variants`), `legacy_rule`, the translated floor.
- The fake embedder must return vectors of the same length as `embedding.vector` (2 in the analog), or `cosine` returns `NaN`.

**7b. Unit, the decorator: `tests/rag/v2/version-dense.test.ts`.** No direct analog (the existing wrapper has no unit test of its own; it is covered through the stage). Build a fake `RetrievalBackend` as in 7a and call `wrapped.search(req)` directly; assert on the returned legs. Request literal: the fields of `BackendSearchRequest` (`src/lib/rag/backend/types.ts:84-105`); `access` comes from `scopeAccessFilter(scope)`.

**7c. Unit, the status rule: `tests/rag/v2/version-dense-result.test.ts`.** Analog: `tests/rag/v2/refusal-routing.test.ts:41-52` and `178-302`.

```typescript
function installV2(similarity = 0.4, env: Record<string, string> = {}) {
  resetActiveChunkingProfilesForTests();
  const { embedder } = fakeEmbedder();
  const rpc = fakeRpcClient();
  installDeps({
    embedder,
    adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()),
    ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', ...env }),
  });
  setRetrievalBackendForTests(fakeBackend(similarity));
}
...
it('refuse beats degraded when analyze was skipped', async () => {
  installV2(0.4);
  await verifyV2Startup();
  const result = await runRetrieval({ scope, query: '...', profile: 'chat', options: { ragMode: 'strict', webSearchEnabled: false },
    stageOverrides: { disabledStages: ['analyze'] }, signal: new AbortController().signal });
  expect(result.status).toBe('empty');
  expect(result.reason).toBe('below_similarity_floor');
});
```

- Copy: `runRetrieval` from `@/lib/rag` end to end with a fake backend whose dense hit is below the floor (0.4), the `installDeps` call, `verifyV2Startup()`.
- Change: the env turns `RAG_LEXICAL_SEARCH`, `RAG_VERSION_SCOPE` and the new switch on; the request carries `retrievalFilters: { versionScope: 'all' }` (form used at `tests/rag-db/embed-version-scope.test.mts:350`); the backend returns a superseded lexical row; the document embedder fails. Expected: `degraded`, the new reason, no candidate. A second case with the embedder working and every value below the floor expects `empty` and `below_similarity_floor` (the rule is not weakened).

**7d. PGlite end to end: `tests/rag-db/version-dense-e2e.test.mts`.** Analog: `tests/rag-db/embed-version-scope.test.mts`.

```typescript
const MODE_ENV = 'EMBED_VERSION_SCOPE_MODE';
if (MODE === undefined) {
  describe('embedded chat and versions in both deployment modes', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(mode, () => {
        const { NODE_TEST_CONTEXT: _context, ...parentEnv } = process.env;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], { cwd: REPO_ROOT, encoding: 'utf8', env: { ...parentEnv, [MODE_ENV]: mode }, timeout: 600_000 });
        ...
async function seedLineage(tenant: { key: string; userId: string | null }, oldText: string, newText: string): Promise<Lineage>
async function withEnv<T>(overrides: Record<string, string>, fn: () => Promise<T>): Promise<T>
async function embedRetrieval(retrievalFilters?: Record<string, unknown>, parseOptions?: { asOfFilter?: boolean })
const searchDetail = (result) => result.stages.filter((stage) => stage.name === 'search').map((stage) => stage.detail ?? '').join(';');
```

| Piece | Lines | Use |
|---|---|---|
| Both-mode children (one child process per deployment mode) | 77-97; mode constants 28-29, 99-102 | copy; rename the env variable |
| `seedLineage` (current v3 with a vector, superseded v1 without, provisional v2; effective dates) | 118-162 | copy; the superseded chunk is inserted with `embedding` NULL (158), which is the case under test |
| Two tenants | 297-298: `own = await seedLineage(...)`; `if (multi) foreign = await seedLineage({ key: \`u:${TWO_TENANT_IDS.userB}\`, ... }, FOREIGN_OLD, FOREIGN_NEW)` | copy; `createTwoTenantDatabase()` at 238, `TWO_TENANT_IDS` from `eval/harness/two-tenant.mts` |
| Fixture env | 243-259: `loadPinnedEvalEnv()`, `fixtureProcessEnv(edge.url)`, then `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=none`, `RAG_EXACT_ID_LOOKUP=false`, `RAG_EMBED_TENANT` in multi mode | copy |
| Fake model that records the prompt | 61-75, 261-268 (`prompts.push(...)`) | copy; the positive row asserts `asked.prompt?.includes('seven units')` |
| Route in process | 164-186 (`inRequest`, `postEmbed`), 277-288 (Next stores, route import) | copy |
| Switch sets | 223-234; `AS_OF_BOTH_ON` at 233 | add the new switch to a new set |
| The row 09-22 could not assert | 386-402; comment 230-232 | the new positive row replaces the "no current, no provisional, no other tenant" assertions with "the superseded text is in the prompt, result `ok`" |
| Foreign-tenant assertions | 363-367, 395, 401 | copy |
| Cleanup | 300-311 | copy |

- The fake edge: `startFakeEdge({ db })` (241) returns `FakeEdge` with `calls: FakeEdgeCall[]` (`eval/harness/fake-edge.mts:27-30`). The embeddings handler records `{ method: 'POST', path: '/v1/embeddings', model }` at `fake-edge.mts:629`; other hosts record `/voyage/v1/embeddings` or `/openrouter/api/v1/embeddings` (578-592). **The analog test never reads `edge.calls`**; the off row ("no extra embedding call") is new: count `edge.calls.filter((c) => c.path === '/v1/embeddings')` before and after, and compare the off run with the base run.
- The call record holds the path and the model, not the texts. "Nothing of tenant B is embedded" therefore cannot be read from `edge.calls` as recorded today; assert it on the result instead (no foreign id in candidates, counts in the search record equal to the own tenant's superseded rows), or prove it in the unit test 7b where the fake embedder records its texts. Whether `startFakeEdge` has an option that records request bodies for embeddings was not found (a body is recorded for rerank calls only, lines 456 and 500); do not edit the shared harness for it.
- `vec(text)` (57-59) seeds stored vectors with `embedText` from `eval/harness/fixture-embedder.mts`, the function the fake edge serves **(C)**, so "same text stored and scored gives the same similarity" is testable with a tolerance.
- Access-group row: no pattern in this analog. The research names `tests/rag-db/access-canary-matrix.test.mts` as the model to mirror and not to edit (owner: plan 09-30) **(C)**.
- A second two-tenant PGlite pattern that calls the pipeline without a route: `tests/rag-db/floor-translated-two-tenant.test.mts` (lines 1-40: `createEmptyFixtureDatabase`, an explicit second user id, an `ENV` literal, `vec`). Use it if the plan wants a row that reads the refusal record directly.

**7e. Switch tests.**

- `tests/ui/config-version-dense-switch.test.ts`: copy `tests/ui/config-phase9-switches.test.ts` (75+ lines) whole; `EXPECTED` (25-36) becomes one entry `{ group: 'retrieval', type: 'enum', options: ['off', 'query_time'], default: 'off', requires: ['RAG_VERSION_SCOPE=true'] }`. Three tests: managed entry (50-59), exactly one generated row and control in its group (61-72), an enum is a select showing the default (74 on). Alternative: add one `EXPECTED` entry to the existing file and edit nothing else; the planner chooses (the existing file is 09-02's).
- `tests/rag/v2/config-hash-version-dense.test.ts`: copy `tests/rag/v2/config-hash-phase9.test.ts`. Keep the pinned literals (15-16) and assert they still hold with the switch unset and set to `off` (50-53, 68-78); one `it.each` row of the "adds exactly one tuning key" shape (82-93) with prerequisites `{ ...V2_DEFAULT_ENV, RAG_VERSION_SCOPE: 'true' }` (the `VERSION` constant, line 80), value `query_time`, key `version_scope_dense`; one "prerequisites unmet adds no key" row (95-102). Setup and teardown 35-47.
- `tests/rag/config.test.ts`: add the field name to `PHASE9_V2_FIELDS` (60); add cases inside the describe at 1863 using its constants (`VERSION` at 1866 is `{ ...V2, RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true' }`), copying the four enum cases at 1874-1895: unset, empty and `off` read `off` with no warning; `query_time` reads on with the prerequisite; without it reads `off` with exactly one warning naming both variables; an unsupported value reads `off` with one warning.

---

### 8. `AGENTS.md` and its test

- Not edited by this plan: `09-PLAN-INDEX.md` line 226 gives `AGENTS.md` and `tests/rag/agents-guide.test.ts` to plan 09-32 only. `AGENTS.md` has no Phase 9 subsection on this base (09-32 is not executed).
- Where the sentence belongs when 09-32 (or a later owner) writes it: section 6, "### Retrieval tuning (Phase 4.2)" (heading at `AGENTS.md:180`), the bullet that starts "- Versions:" (line 187). That bullet already says "history retrieval reaches them through the lexical and deterministic legs only (trace `superseded_dense_unavailable`)"; with the switch on that sentence is no longer the whole truth, so the addition goes right after it in the same bullet, or as one new bullet directly below line 187. Content to hand over: the switch with its default written as `` `RAG_VERSION_SCOPE_DENSE=off` `` (`query_time`), the prerequisite, "off equals today", that superseded text is sent to the embedding host of the serving profile per history request, the cap and deadline file, the detail codes, and that a refusal decided while the scoring failed reads `degraded`.
- What the guide test checks about stated defaults: for each documented block it extracts every `` `RAG_NAME=value` `` with the regex `` /`(RAG_[A-Z0-9_]+)=([^`]*)`/g `` and compares the value with the default in `src/lib/env.ts` (`tests/rag/agents-guide.test.ts:140-153` for Phase 3.2; 203-206, 305-308, 352-355, 422, 479 for other blocks). The direction is guide to code: a default stated in the guide must equal `env.ts`; a switch missing from the guide fails nothing.
- No test in that file targets the Phase 4.2 block or the "Versions:" bullet (grep for `4.2`, `Versions:`, `superseded`: only line 473, the migration re-run rule). So a sentence added there is not checked today; if it states the default, write it exactly as `env.ts` has it (`off`) so a later block test cannot fail on it.

---

## Shared Patterns

### S-1. Off equals today
**Source:** `search.ts:913`, `tuning-params.ts:112-130`, `search.ts:1620-1630`.
**Apply to:** the wiring line, the hash key, the output flag.
Every new thing is a conditional expression whose off branch is today's value: the wrapper is not constructed, the hash key is a conditional spread, the output member is a conditional spread. No stage name is added, so `OPTIONAL_STAGES`, the stage timeouts and the latency budgets do not move.

### S-2. One warning per unmet need
**Source:** `src/lib/rag/config.ts:1487-1502` (`parseNamedChoice`, `problem`).
**Apply to:** the reader in `parsePhase9Switches`.

### S-3. Logs and trace
**Source:** the stage record of `search.ts:1306-1314`; `searchCounts` 1203-1221.
**Apply to:** the wrapper and the wiring.
Fixed snake_case detail codes joined by `joinDetail`; counts are numbers; no chunk text, no query text, no chunk id in a detail, count or log line. A log line, if any, uses the `[Document Search]` prefix with counts only (the as-of check's line is the model **(C)**).

### S-4. Tenant and access
**Source:** `src/lib/rag/backend/types.ts:84-105`; `search.ts:867` (`access`).
**Apply to:** the wrapper.
The wrapper reads only the legs its own `backend.search(req)` returned and the `req.scope` it was given. It never builds a request of its own and never names a tenant. The header read takes the key from `scopeKey(req.scope)`. The memo lives in `runSearchStages`, so nothing outlives the request.

### S-5. Test resets
**Source:** `tests/rag/v2/search-as-of.test.ts:150-166`.
**Apply to:** every new vitest file.
`uninstallDeps()`, `resetRagConfigForTests()`, `resetRetrievalBackendForTests()`, `resetV2StartupForTests()` in both `beforeEach` and `afterEach`; console spies; if the numbers file has a test hook, restore it with `null` in `afterEach`.

### S-6. Neutral fixtures
**Source:** `tests/rag-db/embed-version-scope.test.mts:33-38`.
**Apply to:** every new test.
Invented nouns only (`vantrelquor`, "units per cycle", `quillet`). No word of an example domain in code, tests, the switch name, help text or codes.

---

## No Analog Found

| File | Role | Data flow | Reason |
|---|---|---|---|
| direct unit test of `buildV2Result` | test | transform | none exists; the status rule is tested through `runRetrieval` (`tests/rag/v2/refusal-routing.test.ts`). Follow that, section 7c |

Partial gaps inside rows that do have an analog: the dense-list merge (rule taken from the SQL order, section 1f); a unit test of a backend wrapper alone (section 7b); reading `edge.calls` in a PGlite test (the field exists, no test in the analog reads it, section 7d).

---

## Corrections to the research

| # | The research says | The code says | Consequence |
|---|---|---|---|
| 1 | "Use `buildEmbeddingText` through `embeddingTextOf`" (Part 2, text table; "Don't Hand-Roll") | `embeddingTextOf(chunk: ReembedChunk, ...)` (`src/lib/rag/ingest/reembed/run.ts:163`); `ReembedChunk` needs `templateRow`, `tenantKey`, `id`, `documentId`, `chunkKind`, `hasGap` (`src/lib/rag/ingest/writer.ts:859-869`); a `RankedHit` has none of the first two (`src/lib/rag/backend/types.ts:62-82`). With an empty `templateRow`, `templateHeaderFor` returns `''` silently (`embedding-text.ts:61-68`) | An adapter from the hit is needed, and the "leave rows of a doc type with a header template unscored" rule must be tested by the new module itself (`getProcessingProfile(docType).embedding_text_template?.header`) before the call; the helper will not report it. Without that test such rows get a text without their header and a drifted similarity, uncounted |
| 2 | "`src/lib/rag/v2/pipeline.ts`: modified, one line: pass the flag to buildV2Result" (Part 7, "Recommended structure") | The one precedent of a value carried from the search output to the result, `sourceRecheck`, takes three edits in `pipeline.ts`: the `let` at 197, the read at 549, the pass at 769 | Three small edits, all near lines other plans touch (09-24 owns one line near the search call). State it in the hot-file entry |
| 3 | Row 16: `tests/rag/config.test.ts` gets "reader cases" | `PHASE9_V2_FIELDS` at line 60 lists the Phase 9 fields that older `v2` snapshots leave out (`withoutPhase42`, 62-64). A new `V2Config` field not named there makes those snapshot comparisons fail | Add the field name to that list in the same commit as the `V2Config` field |
| 4 | Assumption A2: "Whether the header store still holds a superseded chunk's header is not known" | `rag_attribute_headers` by chunk ids (`supabase/migrations/1006_attribute_header.sql:223-227`) filters on the tenant, `d.status <> 'deleted'` and equal stamps on chunk and document; it has no `is_current` test | A superseded chunk's header is returned while its stamp is in step with its document's. A chunk out of step gets no header (text without it): count or leave unscored, the planner decides. A2 is no longer an assumption; the Task 2 test is still worth keeping |
| 5 | The validation table names `tests/rag/v2/version-dense-result.test.ts` as a unit test of the result rule, and says "the two-tenant test asserts the embedder never receives foreign text" from the PGlite file | No test calls `buildV2Result` directly. `FakeEdgeCall` for `/v1/embeddings` records the path and the model only (`eval/harness/fake-edge.mts:629`), not the texts, and the analog PGlite test never reads `edge.calls` | Write the status test through `runRetrieval` (section 7c). Prove "no foreign text is embedded" in the unit test with a recording fake embedder, and by ids and counts in the PGlite file |
| 6 | Not mentioned: an existing test pins "a refusal wins over a degraded stage" | `tests/rag/v2/refusal-routing.test.ts:288-302`, "refuse beats degraded when analyze was skipped" | The new rule is an exception keyed on the flag only; that test must pass unchanged. Name it in the plan's verification |
| 7 | "An existing cosine helper": not looked for; the code example computes inline | `export function cosine` at `src/lib/rag/embeddings/verify-route.ts:59-70`, returns `NaN` on a length mismatch or a zero vector | Import it; treat `NaN` as unscored |
| 8 | Row 14: `tests/rag-db/eval-v2-overlay.test.mts`, "the exact allow-list (line 119)" | The test title at line 115 spells the count ("the five Phase 9 switches"), and `eval/harness/run-config.mts:178` has the same count in a comment | If row 12 is taken, both texts change with the list |
| 9 | Part 2: the wrapper memo is "created inside `runSearchStages`" (right) but the example builds the wrapper options at line 913 | Line 913 is inside `runLegs` (898), which runs twice on the identifier fallback (1482, 1486) | Declare the memo and the outcome list at 886-887, beside `scoringOutcomes`; only the wrapper construction sits at 913 |
| 10 | Part 1.1 and the trace note treat the `superseded` count as present under any history scope | `search.ts:1218`: `...(historyScope ? { superseded: supersededCount(value) } : {})`, keyed on the request's own scope, not on `anyHistoryScope` (which also covers a sub-question's scope, 858) | New count keys keyed on `anyHistoryScope` (the wrapper's condition) will appear in runs where `superseded` does not. Choose one key and say so in the trace assertions |
| 11 | "the as-of check failure and binding-leg failure are the precedents" for a degraded search stage (the brief's wording; the research's "as the existing precedent does") | The as-of check degrades its own record, named `source_recheck`, not `search`. The search record is degraded by `extraFailed`, `versionDegraded` and `selection().degraded` (1311) | Copy the `extraFailed` operand, not the as-of stage |

Checked and found right: every line number of the 17 config rows (section 6 table); the wrapper line 913 and the wrapper analog 427-443; `BINDING_STAGE_MARGIN_MS` 310-311 and 935-938; `result.ts:392-395`; `deriveStatus` at `src/lib/rag/pipeline.ts:258-266`; `embed-write.ts` 124-133 and 447-448; `reembed/run.ts` 163-189 and 358-363; `embedding-text.ts` 20-31; `deps.ts` 44-51, 275-287, 341-343; the three generator commands; `types.ts` needs no line (A6); the seam test rule (Pitfall 8). The base commit named in the research header (`fe4596b2`) is not this checkout's head (`eb176efa`); the product files read here carry the 09-22 state the research describes.

Not verified here (tagged **(C)** above): the SQL line numbers of migration 1043; the route line numbers in `src/app/api/chat/route.ts` and `src/app/api/embed/chat/route.ts`; `python-core.ts:215-221`; `cache/bypass.ts:155`; assumptions A1, A3, A4, A5, A7.

---

## Metadata

**Analog search scope:** `src/lib/rag/v2/`, `src/lib/rag/ingest/` (reembed, stages, text, attributes), `src/lib/rag/embeddings/`, `src/lib/rag/references/`, `src/lib/rag/backend/types.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/config.ts`, `src/lib/rag/pipeline.ts`, `config/rag/`, `scripts/` (init-env, config-server, env-manifest, check-config, gen-pipeline-doc, check-rag-boundary), `eval/harness/` (run-config, eval-env, fake-edge), `tests/rag/v2/`, `tests/rag/helpers/`, `tests/rag-db/`, `tests/rag-e2e/`, `tests/ui/`, `AGENTS.md`, `supabase/migrations/1006_attribute_header.sql`.
**Files opened:** 34 (targeted ranges; no file read twice over the same range).
**Planning inputs read:** `09-34-RESEARCH.md` (whole), `09-PLAN-INDEX.md` (rules, hot files), `09-02-SUMMARY.md`, `09-22-SUMMARY.md`, `09-PATTERNS.md` (format). `09-02-PLAN.md` and `09-22-PLAN.md` were not opened: their SUMMARY files and the code they produced were read instead.
**Pattern extraction date:** 2026-12-08
