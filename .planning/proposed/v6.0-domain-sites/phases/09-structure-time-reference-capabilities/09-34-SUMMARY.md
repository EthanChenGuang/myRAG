# Plan 09-34 summary: query-time dense scoring of superseded versions (`RAG_VERSION_SCOPE_DENSE`)

**Branch:** `exec/09-34`. **Base:** `exec/09-24` @ `b6ed554c` (holds 09-22, 09-35, 09-24). **No migration.** The switch ships off.

## What was built

With `RAG_VERSION_SCOPE_DENSE=query_time` and an effective `RAG_VERSION_SCOPE`, a search that reads past versions (an as-of date, or `versions` as a range or `all`) sends its superseded lexical-only rows through a backend decorator, `withVersionDense` (`src/lib/rag/v2/version-dense.ts`). The decorator:

- embeds those rows once per request, using the document side of the serving profile (`RagDeps.documentEmbedder`);
- scores each row by cosine against the query vector of the search that found it;
- merges the scored rows into that search's dense list before fusion.

The floors, fusion and assembly then read a past version the way they read a current one. `rank.ts`, `context.ts`, `assemble.ts` and `python-core.ts` are unchanged.

If the scoring fails or misses its deadline:

- the legs stay exactly as the backend returned them;
- the search stage reads `degraded`;
- a refusal decided in that state reads `degraded` with reason `version_dense_incomplete`, never `empty`.

With the switch off, the decorator is never constructed.

## Commits (RED before GREEN)

| Task | Commit | Kind |
|---|---|---|
| 1 Step 1 | `58a19f6d` | RED: switch reader, generated row, hash, PGlite rows |
| 1 commit point A | `09d9806a` | config sync set, reader, hash key, generated files (no decorator) |
| 1 Step 7 | `2f4a7289` | RED: numbers file, loader, deps member, decorator stub (returns the backend), 2 vitest files |
| 1 commit point B | `000f6095` | decorator and wiring; seam classification |
| 2 Step 1 | `a653a62f` | RED: result rule, output flag, case 4; D-40 and query-layer guards (also the `lexicalLimit > 0` eligibility line, see deviation 3) |
| 2 GREEN | `3ea6aea6` | output flag, 3 pipeline lines, result rule |
| 3 Step 1 | `e26dbf40` | RED: run-config accepted values, overlay allow-list |
| 3 Step 2 | `423a5247` | `PHASE9_SWITCH_VALUES` entry |
| 3 Steps 3–5 | `84802807` | two-tenant, current-scope, access and purity rows (guards) |

The executor did not hand back at commit point A, so no `09-34-CHECKPOINT.md` exists. All three gates of commit point A passed before the push.

### RED runs

**Task 1 Step 1** failed on these assertions:
- 8 switch-reader cases;
- 4 generated-row cases;
- 2 hash cases (one-key, differing hash);
- the PGlite positive rows, the pure case under the switch, and the one-call-more row, in both modes.

These passed (guards): the pinned literals, the index.html no-field case, the off rows, and the pure-case control.

**Task 1 Step 7** had 24 cases failing on assertions. These 33 passed as guards:
- loader cases;
- pass-through cases;
- text-parity cases;
- header-off;
- code and counts;
- the off and current-scope stage cases.

**Task 2** failed on:
- the 2 failure cases of the result file;
- the output-flag case;
- PGlite case 4 (`empty` where `degraded` was expected).

**Task 3** failed on the 2 accepted-value cases and the overlay comparison.

### Guards and the control that shows each can fail

- **D-40 rows** (`ref:0`-only, `exact_id`-only, `table:0`-only, `term:0`, binding leg): each asserts its own list rank exists. The scoring rows in the same file show the embedder is live.
- **Query-layer guards:** `standaloneSimilarity` and `translatedSimilarity` equal the exact cosine of the variant's vector.
- **Case 2:** asserted equal with the switch on and off.
- **N34-3:** the scored and stored similarities agree within 1e-5. The row asserts both candidates exist.
- **Refusal-routing case:** `refuse beats degraded when analyze was skipped` passes unedited.
- **Two tenants** (multi-tenant child):
  - live control: the own superseded text is in the recorder;
  - the child first asserts that the second tenant's lineage exists;
  - `version_dense_scored` is 1 under as-of and 2 under `all`, checked against an SQL count of 2 superseded own chunks.
- **Access groups** (both modes): the member control embeds, scores and returns the restricted superseded chunk (scored 2). The outsider is scored 1, open rows only.
- **Current scope:** asserted that the hash differs. All other fields are equal after removing `retrievalConfigHash`, `traceId` and each stage's `startedAt`/`endedAt`/`latency_ms`.
- **Purity:** the 09-35 runner's `all_on` row, with the switch in `extraEnv` and a recording `documentEmbedder` in `extraDeps`. Liveness: texts embedded > 0. Result in both modes: `wrong_returned=0 wrong_handed=0`, 28 cross runs, 11 families.

## Names read from 09-24 and 09-35

- **09-24:** `requestFilters` / `proposedFilters`, `proposedFallbackFilters`, `appliedState`, and the `runLegs(identifiers, legCodes, state)` rerun.
  - The request-level state `versionDense` is declared beside `scoringOutcomes`.
  - The decorator is built inside `runLegs` only when that run's `anyHistoryScope` is set. The proposal-fallback rerun has none.
- **09-35:** `openAsOfMatrix`, `runAsOfPurityRows(harness, { rows, effectiveDates, sourceRecheck, extraEnv, extraDeps })`, `AS_OF_MATRIX_ROWS` (`all_on`), `runModeChild`, `formatAsOfMatrixSummary`, `closeAsOfMatrix`, `harness.report`. These are used in `tests/rag-db/version-dense-purity.test.mts`.

## Files outside `files_modified`

None.

## Gates (all prefixed with the env-unset prefix, foreground unless noted)

| Command | Result |
|---|---|
| check-config, check-settings-classification, gen-pipeline-doc --check, eval-env --check, check-release-defaults, check-language-literals, check-identifier-domain-words, check-rag-boundary, check-migration-numbers | all exit 0 |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json`; `npm run typecheck:new` | 0 errors; no Phase 1 type errors |
| commit A gate 2 (10 vitest files) | 822 passed |
| commit B gate 1 (9 vitest files incl. python-core-seam) | 388 passed |
| Task 2 gate 1 (11 files incl. refusal-routing, chat-status, embed-route) | 445 passed |
| Task 2 gate 2 (every test importing `v2/result` / `v2/pipeline`) | 11 files, 299 passed |
| Task 3 gate 1 (5 hash / run-config files) | 231 passed |
| PGlite: version-dense-e2e (2 modes), version-dense-access (10), version-dense-purity (2 modes), as-of-retrieval-matrix (4), as-of-legs (25, 1 skip as on base), embed-version-scope (2), eval-v2-overlay (37) | all fail 0 |
| PGlite: source-recheck 21, version-scope 23, version-scope-e2e 2, binding-leg-two-tenant 4, translations-two-tenant 8, search-path-empty 26, definer-search-path-pglite 6, base-invoker-grants 6, purge-grants 23, schema-equality 45, access-catalog-sentinel 16, access-readiness 28 | all fail 0 |
| `npm run test-rag -- --out eval/out/09-34`; `--fixture-mode ingest` | `paired.all_zero == true` both |
| defaults-equal-phase54 | pass 14 fail 0 |
| defaults-equal-phase53 | pass 16 fail 0 |
| defaults-equal-phase9 | pass 16, fail 1 before deviation 8; pass 17, fail 0 after it |
| full vitest, sharded: `tests/rag` | 824 files passed, 4 skipped (17155 tests). `finetune-probe-parity` first failed on a missing numpy; it passed after `uv sync --extra finetune-data` in `eval/` (environment only). |
| full vitest: everything else | 386 files, 6536 passed |
| unedited-paths check (Task 3) | exit 0 before deviation 8; afterwards every named path is unedited except the one approved line in `tests/rag-e2e/defaults-equal-phase9.test.mts` |

Environment steps:
- `git fetch --unshallow`: the defaults-equal reference commit is not in a shallow clone.
- `uv sync` in `rag-sidecar` and `eval` with `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt`.

## Measurement (positive as-of row, chat strict)

| Mode | texts | tokens | search stage, off | search stage, on |
|---|---|---|---|---|
| single-tenant | 1 | 13 | 27 ms | 31 ms |
| multi-tenant | 1 | 13 | 18 ms | 15 ms |

## A7 (boundary check)

`check-rag-boundary` passes with `embedBatch` imported in `src/lib/rag/deps.ts` and a `documentEmbedder` call in `src/lib/rag/v2/version-dense.ts`.

## Read-only Python refusal criteria

| Check | Result |
|---|---|
| `return 'version_scope'` in `python-core.ts` | 3 |
| `"code": "version_scope"` in capabilities | 1 |
| `code: 'version_scope'` in the seam test | 5 |

The seam file passes.

## Deviations

1. **`tests/rag-e2e/defaults-equal-phase9.test.mts` fails 1 case, not edited.**
   - The failing case: "every eval-pin name added since the recorded commit is a switch of the phase at its default or a later pin addition".
   - Message: `RAG_VERSION_SCOPE_DENSE was added to the eval pin since the recorded commit and is neither a switch of the phase nor a later pin addition`.
   - It fails because of the new variable name alone.
   - The plan says the file passes unedited and lists it as never edited (and in the unedited-paths check), so the plan contradicts itself here.
   - Fix for the dispatcher or owner to decide: one entry `RAG_VERSION_SCOPE_DENSE: 'off', // plan 09-34` in its `LATER_PIN_ADDITIONS` (or in `PHASE9_SWITCHES`).
   - The other 16 cases pass, including the reference equality across entry points.
2. **Result-test harness:** `fakeRpcClient` was replaced by a local RPC that answers `rag_document_versions`. Without it the context stage reads `degraded` (`version_labels_unavailable`) for any history-scope result. Product code is unchanged.
3. **Eligibility also needs `lexicalLimit > 0`.** A request with no lexical leg has nothing to score, and this keeps a binding control leg under an as-of date from being treated as eligible. The line landed in the Task 2 RED commit `a653a62f`, not a GREEN commit.
4. **Run-config non-echo case** uses the distinctive value `unexpected-value`, as `tests/eval-phase9-run-configs.test.ts` does. `on` and `1` are substrings of ordinary message words, so a non-echo check on them proves nothing. All five refused values are still asserted refused.
5. **Purity liveness** reads a recording `documentEmbedder` (texts embedded > 0). The 09-35 runner does not expose per-run search counts.
6. **e2e off rows:** the "+1 embedding call with the switch on" assertion is its own test, so the off rows stay guards at RED.

7. **Environment:** `git fetch --unshallow` and `uv sync` (see the gates section).
8. **`tests/rag-e2e/defaults-equal-phase9.test.mts` edited by one line (plan contradiction, resolves deviation 1).** The dispatcher decided (orchestrator under standing authority; the owner may overturn it) that `RAG_VERSION_SCOPE_DENSE` is a Phase 9 switch. Change: `RAG_VERSION_SCOPE_DENSE: 'off', // plan 09-34` added to `PHASE9_SWITCHES`, nothing else. The file now reads pass 17, fail 0. In the unedited-paths check this file is the one approved exception; every other named path is still unedited.

## Doc lines for AGENTS.md

Where: section 6, "### Retrieval tuning (Phase 4.2)", right after the bullet that starts "- Versions:" (for plan 09-32 or a later documentation task).

Content:
- `RAG_VERSION_SCOPE_DENSE=off` (`query_time`) needs an effective `RAG_VERSION_SCOPE`. Unmet, it logs one `[RAG Config]` warning and reads `off`. Off equals today.
- With it on, a request whose version scope is not current (an as-of date, or `versions` as a range or `all`; chat, embed with `RAG_EMBED_VERSION_SCOPE`, eval; never voice) sends the text of superseded chunks that the lexical leg found to the embedding host of the serving profile. Those chunks are scored by cosine and merged into the dense list before fusion.
- `config/rag/version-scope-dense.json` holds N34-1 (`max_texts_per_request` 150) and N34-2 (`deadline_ms` 3000, always inside the search stage budget).
- Search detail codes: `version_dense_query_time`, `version_dense_deadline`, `version_dense_failed`.
- Count keys: `version_dense_scored`, `version_dense_over_cap`, `version_dense_unscorable`, `version_dense_failed`.
- A refusal decided while the scoring failed or was late reads `degraded` with `version_dense_incomplete`, so strict mode answers "knowledge base temporarily unavailable".
- `superseded_dense_unavailable` keeps its meaning beside them.
- Python runtime: refuses with `version_scope`.

## Stated limits

- **D-47:** with `RAG_SOURCE_RECHECK=true`, a plain `versions` range or `all` still drops superseded hits after the cap. Under an as-of date, the as-of check replaces the recheck.
- **Table chunks under `RAG_TABLE_ROW_SERIALIZATION`:** the row lines are not rebuilt.
- **Attribute header out of step:** a chunk whose header stamp is out of step with its document is scored without the header. A document type with a header template and no stored header is unscorable and counted.
- **Voice:** never gets a version scope.
- **External backends:** a history scope is routed to pgvector, so the decorator only wraps pgvector.
- **Python runtime:** it refuses a non-current scope (`version_scope`), so TS serves it.
- **Cap:** rows over the cap stay unscored.
- **Legacy writers:** superseded versions written by the legacy writers may drift (A5, not verified).
- **Result-test fake:** the context stage needs `rag_document_versions` answered, or it degrades (deviation 2; test fake only).

## For the owner

1. Turning `RAG_VERSION_SCOPE_DENSE` on at any site sends the text of superseded chunks to the serving profile's embedding vendor on each history request (at most 150 texts a request). It needs the owner's confirmation, and once the gate population is `real`, a passing ship check.
2. CAP-12 (stored history vectors, option E) stays open.
3. Fail closed (D-28): when the scoring of a history request fails or is late and every other candidate is below the floor, strict mode with web search off answers "knowledge base temporarily unavailable", never "information not available". An embedding host that is down shows as the outage message on history questions only.
